// In-memory implementation of just the MongoDB operations used by the app.

/** Every value at a dotted path, looking into arrays like MongoDB does. */
function valuesAt(doc, path) {
  return path.split(".").reduce(
    (found, part) =>
      found.flatMap((value) => {
        const items =
          Array.isArray(value) && !/^\d+$/.test(part) ? value : [value];
        return items.map((item) => item?.[part]).filter((v) => v !== undefined);
      }),
    [doc],
  );
}
const plain = (value) => (value instanceof Date ? value.getTime() : value);
const same = (a, b) =>
  plain(a) === plain(b) ||
  (!!a &&
    !!b &&
    typeof a === "object" &&
    JSON.stringify(a) === JSON.stringify(b));
const compares = (test) => (value, limit) =>
  typeof plain(value) === typeof plain(limit) &&
  test(plain(value), plain(limit));
const orders = {
  $gt: compares((a, b) => a > b),
  $gte: compares((a, b) => a >= b),
  $lt: compares((a, b) => a < b),
  $lte: compares((a, b) => a <= b),
};

function matchesOperators(doc, key, operators) {
  const found = valuesAt(doc, key);
  // A condition on an array holds if it holds for the array or an item.
  const values = found.flatMap((v) => (Array.isArray(v) ? [v, ...v] : [v]));
  const equals = (wanted) =>
    values.some((value) => same(value, wanted)) ||
    (wanted === null && !found.length);
  return Object.entries(operators).every(([operator, wanted]) => {
    if (orders[operator])
      return values.some((value) => orders[operator](value, wanted));
    switch (operator) {
      case "$eq":
        return equals(wanted);
      case "$ne":
        return !equals(wanted);
      case "$in":
        return wanted.some(equals);
      case "$nin":
        return !wanted.some(equals);
      case "$exists":
        return found.length > 0 === wanted;
      case "$not":
        return !matchesOperators(doc, key, wanted);
      case "$size":
        return found.some((v) => Array.isArray(v) && v.length === wanted);
      case "$regex":
        return values.some(
          (value) =>
            typeof value === "string" &&
            new RegExp(wanted, operators.$options).test(value),
        );
      case "$options":
        return true;
      default:
        throw new Error(`The fake database has no ${operator}`);
    }
  });
}
const isOperators = (value) =>
  !!value &&
  typeof value === "object" &&
  Object.keys(value).some((key) => key.startsWith("$"));

function match(doc, query) {
  return Object.entries(query).every(([key, value]) => {
    if (key === "$and") return value.every((item) => match(doc, item));
    if (key === "$or") return value.some((item) => match(doc, item));
    return matchesOperators(
      doc,
      key,
      isOperators(value) ? value : { $eq: value },
    );
  });
}

/** MongoDB refuses to change a field and something inside it at once. */
function assertNoConflicts(update) {
  const paths = Object.values(update).flatMap((fields) => Object.keys(fields));
  paths.forEach((path, i) => {
    if (paths.some((o, j) => i !== j && `${o}.`.startsWith(`${path}.`)))
      throw new Error(`Updating the path '${path}' would create a conflict`);
  });
}

const changes = {
  $set: (old, value) => structuredClone(value),
  $inc: (old = 0, value) => old + value,
  $push: (old = [], value) => [
    ...old,
    ...structuredClone(value?.$each ?? [value]),
  ],
  $addToSet: (old = [], value) =>
    (value?.$each ?? [value]).reduce(
      (list, item) =>
        list.some((other) => same(other, item))
          ? list
          : [...list, structuredClone(item)],
      old,
    ),
  $pull: (old, value) =>
    old?.filter((item) =>
      value && typeof value === "object"
        ? !match(item, value)
        : !same(item, value),
    ),
};

function applyUpdate(
  row,
  { $setOnInsert, $unset = {}, ...update },
  options = {},
) {
  const filtersByAlias = new Map();
  for (const filter of options.arrayFilters || []) {
    const [firstKey] = Object.keys(filter);
    const alias = firstKey?.split(".")[0];
    if (alias) {
      const subQuery = Object.fromEntries(
        Object.entries(filter).map(([k, v]) => [k.slice(alias.length + 1), v]),
      );
      filtersByAlias.set(`$[${alias}]`, subQuery);
    }
  }
  const targetsOf = (path, create) => {
    const parts = path.split(".");
    const key = parts.pop();
    let nodes = [row];
    for (const part of parts) {
      if (filtersByAlias.has(part)) {
        const subQuery = filtersByAlias.get(part);
        nodes = nodes.flatMap((n) =>
          Array.isArray(n) ? n.filter((item) => match(item, subQuery)) : [],
        );
      } else {
        nodes = nodes
          .map((n) => (create ? (n[part] ??= {}) : n?.[part]))
          .filter(Boolean);
      }
    }
    return nodes.map((parent) => [parent, key]);
  };
  for (const [operator, fields] of Object.entries(update)) {
    if (!changes[operator])
      throw new Error(`The fake database has no ${operator}`);
    for (const [path, value] of Object.entries(fields)) {
      for (const [parent, key] of targetsOf(path, operator !== "$pull")) {
        const next = changes[operator](parent?.[key], value);
        if (next !== undefined) parent[key] = next;
      }
    }
  }
  for (const path of Object.keys($unset)) {
    for (const [parent, key] of targetsOf(path, false)) {
      if (parent) delete parent[key];
    }
  }
}

function projectDoc(doc, projection) {
  if (!doc || !projection || !Object.keys(projection).length) return doc;
  const entries = Object.entries(projection);
  const inclusive = entries.some(([k, v]) => k !== "_id" && Boolean(v));
  if (!inclusive) {
    const copy = structuredClone(doc);
    for (const [path, keep] of entries) {
      if (!keep) {
        const parts = path.split(".");
        const last = parts.pop();
        const parent = parts.reduce((o, p) => o?.[p], copy);
        if (parent) delete parent[last];
      }
    }
    return copy;
  }
  const out = {};
  if (projection._id !== 0 && "_id" in doc) out._id = structuredClone(doc._id);
  for (const [path, keep] of entries) {
    if (!keep || path === "_id") continue;
    const parts = path.split(".");
    const val = parts.reduce((o, p) => o?.[p], doc);
    if (val !== undefined) {
      const last = parts.pop();
      const target = parts.reduce((o, p) => (o[p] ??= {}), out);
      target[last] = structuredClone(val);
    }
  }
  return out;
}

export function fakeDatabase() {
  const rows = {
    exams: [],
    questions: [],
    grades: [],
    exams_legacy_backup: [],
    attempts: [],
    assets: [],
    recordings: [],
    exam_drafts: [],
    user_preferences: [],
    user_profiles: [],
    accounts: [],
    account_sessions: [],
    password_reset_requests: [],
    blog_posts: [],
    feedbacks: [],
    admin_modules: [],
    admin_operations: [],
    classrooms: [],
    class_assignments: [],
    chat_conversations: [],
    chat_messages: [],
    chat_settings: [],
    chat_files: [],
    chat_file_chunks: [],
    social_posts: [],
    social_comments: [],
    social_people: [],
    social_friends: [],
    social_stories: [],
    social_reports: [],
    social_files: [],
    social_file_chunks: [],
    notifications: [],
    activity_log: [],
  };
  const uniqueIndexes = new Map();
  const state = { readError: false, writeError: false, failWritesTo: null };
  const checkUnique = (name, candidate, ignoreId) => {
    for (const fields of uniqueIndexes.get(name) || []) {
      const vals = fields.map((f) => valuesAt(candidate, f)[0]);
      if (vals.every((v) => v === undefined)) continue;
      const conflict = rows[name].some(
        (other) =>
          other._id !== ignoreId &&
          fields.every((f, idx) => same(valuesAt(other, f)[0], vals[idx])),
      );
      if (conflict)
        throw Object.assign(Error("duplicate key"), { code: 11000 });
    }
  };
  const db = {
    collection(name) {
      rows[name] ??= [];
      return {
        async insertOne(document) {
          if (state.writeError || state.failWritesTo === name)
            throw Error("write failed");
          if (
            document._id !== undefined &&
            rows[name].some((row) => same(row._id, document._id))
          )
            throw Object.assign(Error("duplicate key"), { code: 11000 });
          checkUnique(name, document, Symbol("new"));
          rows[name].push(structuredClone(document));
          return { insertedId: document._id };
        },
        async insertMany(documents) {
          for (const document of documents) await this.insertOne(document);
          return { insertedCount: documents.length };
        },
        async updateMany(query, update) {
          const found = rows[name].filter((row) => match(row, query));
          for (const { _id } of found) await this.updateOne({ _id }, update);
          return { matchedCount: found.length };
        },
        async deleteOne(query) {
          if (state.writeError) throw Error("write failed");
          const index = rows[name].findIndex((row) => match(row, query));
          if (index >= 0) rows[name].splice(index, 1);
          return { deletedCount: index >= 0 ? 1 : 0 };
        },
        async deleteMany(query) {
          if (state.writeError) throw Error("write failed");
          const before = rows[name].length;
          rows[name] = rows[name].filter((row) => !match(row, query));
          return { deletedCount: before - rows[name].length };
        },
        async createIndex(spec, options = {}) {
          if (options.unique && spec && typeof spec === "object") {
            const list = uniqueIndexes.get(name) || [];
            const fields = Object.keys(spec);
            if (
              !list.some((existing) => existing.join(",") === fields.join(","))
            )
              list.push(fields);
            uniqueIndexes.set(name, list);
          }
        },
        async estimatedDocumentCount() {
          if (state.readError) throw Error("offline");
          return rows[name].length;
        },
        async countDocuments(query = {}) {
          if (state.readError) throw Error("offline");
          return rows[name].filter((row) => match(row, query)).length;
        },
        listIndexes() {
          return {
            async toArray() {
              return [];
            },
          };
        },
        async findOne(query = {}, options = {}) {
          if (state.readError) throw Error("offline");
          const found =
            rows[name]
              .filter((row) => match(row, query))
              .sort(
                (a, b) => (a.count - b.count) * (options.sort?.count || 1),
              )[0] || null;
          return found
            ? projectDoc(structuredClone(found), options.projection)
            : null;
        },
        async updateOne(query, update, options = {}) {
          if (state.writeError || state.failWritesTo === name)
            throw Error("write failed");
          assertNoConflicts(update);
          let row = rows[name].find((row) => match(row, query));
          if (!row && options.upsert) {
            const base = Object.fromEntries(
              Object.entries(query).filter(
                ([k, v]) => !k.startsWith("$") && !isOperators(v),
              ),
            );
            const draft = structuredClone({ ...base, ...update.$setOnInsert });
            applyUpdate(draft, update, options);
            checkUnique(name, draft, Symbol("upsert"));
            rows[name].push(draft);
            return { matchedCount: 0, upsertedCount: 1 };
          }
          if (row) {
            const draft = structuredClone(row);
            applyUpdate(draft, update, options);
            checkUnique(name, draft, row._id);
            Object.keys(row).forEach((k) => delete row[k]);
            Object.assign(row, draft);
          }
          return { matchedCount: row ? 1 : 0 };
        },
        async findOneAndUpdate(query, update, options = {}) {
          if (state.writeError || state.failWritesTo === name)
            throw Error("write failed");
          assertNoConflicts(update);
          let row = rows[name].find((row) => match(row, query));
          const before = row ? structuredClone(row) : null;
          if (!row && options.upsert) {
            const base = Object.fromEntries(
              Object.entries(query).filter(
                ([k, v]) => !k.startsWith("$") && !isOperators(v),
              ),
            );
            row = structuredClone({ ...base, ...update.$setOnInsert });
            applyUpdate(row, update, options);
            checkUnique(name, row, Symbol("upsert"));
            rows[name].push(row);
          } else if (row) {
            const draft = structuredClone(row);
            applyUpdate(draft, update, options);
            checkUnique(name, draft, row._id);
            Object.keys(row).forEach((k) => delete row[k]);
            Object.assign(row, draft);
          }
          const out = options.returnDocument === "after" ? row : before;
          return out
            ? projectDoc(structuredClone(out), options.projection)
            : null;
        },
        find(query = {}, findOptions = {}) {
          let sorting = {},
            offset = 0,
            limit = Infinity;
          return {
            async *[Symbol.asyncIterator]() {
              for (const row of await this.toArray()) yield row;
            },
            sort(value) {
              sorting = value;
              return this;
            },
            skip(value) {
              offset = value;
              return this;
            },
            limit(value) {
              limit = value;
              return this;
            },
            async toArray() {
              if (state.readError) throw Error("offline");
              return rows[name]
                .filter((row) => match(row, query))
                .sort((a, b) => {
                  for (const [key, direction] of Object.entries(sorting))
                    if (a[key] < b[key]) return -direction;
                    else if (a[key] > b[key]) return direction;
                  return 0;
                })
                .slice(offset, offset + limit)
                .map((row) =>
                  projectDoc(structuredClone(row), findOptions.projection),
                );
            },
          };
        },
        aggregate(pipeline) {
          const evalExpr = (doc, expr) => {
            if (typeof expr === "string") {
              if (expr.startsWith("$")) return valuesAt(doc, expr.slice(1))[0];
              return expr;
            }
            if (expr && typeof expr === "object") {
              if (expr.$dateToString) {
                const { date, timezone } = expr.$dateToString;
                const raw = evalExpr(doc, date);
                if (!raw) return null;
                return new Intl.DateTimeFormat("en-CA", {
                  timeZone: timezone || "UTC",
                }).format(new Date(raw));
              }
              if (expr.$ifNull) {
                for (const branch of expr.$ifNull) {
                  const v = evalExpr(doc, branch);
                  if (v !== undefined && v !== null) return v;
                }
                return null;
              }
              if (expr.$isNumber !== undefined) {
                const v = evalExpr(doc, expr.$isNumber);
                return typeof v === "number" && Number.isFinite(v);
              }
              if (expr.$cond) {
                const [cond, thenVal, elseVal] = expr.$cond;
                const ok =
                  cond && typeof cond === "object" && "$isNumber" in cond
                    ? evalExpr(doc, cond)
                    : Boolean(evalExpr(doc, cond));
                return evalExpr(doc, ok ? thenVal : elseVal);
              }
              if (expr.$eq) {
                return same(
                  evalExpr(doc, expr.$eq[0]),
                  evalExpr(doc, expr.$eq[1]),
                );
              }
              if (expr.$ne) {
                return !same(
                  evalExpr(doc, expr.$ne[0]),
                  evalExpr(doc, expr.$ne[1]),
                );
              }
            }
            return expr;
          };
          const runPipeline = (input, stages) => {
            let current = input;
            for (const stage of stages) {
              if (stage.$match) {
                current = current.filter((row) => match(row, stage.$match));
              } else if (stage.$sort) {
                const sorting = stage.$sort;
                current = [...current].sort((a, b) => {
                  for (const [key, direction] of Object.entries(sorting)) {
                    const av = valuesAt(a, key)[0];
                    const bv = valuesAt(b, key)[0];
                    if (av < bv) return -direction;
                    if (av > bv) return direction;
                  }
                  return 0;
                });
              } else if (stage.$skip !== undefined) {
                current = current.slice(stage.$skip);
              } else if (stage.$limit !== undefined) {
                current = current.slice(0, stage.$limit);
              } else if (stage.$project) {
                current = current.map((doc) => projectDoc(doc, stage.$project));
              } else if (stage.$sample) {
                const copy = [...current];
                for (let i = copy.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [copy[i], copy[j]] = [copy[j], copy[i]];
                }
                current = copy.slice(0, stage.$sample.size);
              } else if (stage.$group) {
                const { _id, ...accs } = stage.$group;
                const groups = new Map();
                for (const row of current) {
                  const keyVal = _id === null ? null : evalExpr(row, _id);
                  const mapKey = JSON.stringify(keyVal);
                  let entry = groups.get(mapKey);
                  if (!entry) {
                    entry = { _id: keyVal };
                    for (const [k, spec] of Object.entries(accs)) {
                      if ("$sum" in spec) entry[k] = 0;
                      else if ("$max" in spec) entry[k] = null;
                      else if ("$addToSet" in spec) entry[k] = new Set();
                    }
                    groups.set(mapKey, entry);
                  }
                  for (const [k, spec] of Object.entries(accs)) {
                    if ("$sum" in spec) {
                      const val =
                        typeof spec.$sum === "number"
                          ? spec.$sum
                          : evalExpr(row, spec.$sum);
                      entry[k] += Number.isFinite(val) ? val : 0;
                    } else if ("$max" in spec) {
                      const val = evalExpr(row, spec.$max);
                      if (
                        val !== null &&
                        val !== undefined &&
                        (entry[k] === null || val > entry[k])
                      )
                        entry[k] = val;
                    } else if ("$addToSet" in spec) {
                      const val = evalExpr(row, spec.$addToSet);
                      if (val !== null && val !== undefined) entry[k].add(val);
                    }
                  }
                }
                current = [...groups.values()].map((entry) => {
                  const out = { _id: entry._id };
                  for (const [k, spec] of Object.entries(accs)) {
                    out[k] = "$addToSet" in spec ? [...entry[k]] : entry[k];
                  }
                  return out;
                });
              } else if (stage.$facet) {
                const out = {};
                for (const [k, sub] of Object.entries(stage.$facet)) {
                  out[k] = runPipeline(current, sub);
                }
                current = [out];
              }
            }
            return structuredClone(current);
          };
          return {
            async toArray() {
              if (state.readError) throw Error("offline");
              return runPipeline(rows[name], pipeline);
            },
          };
        },
        async bulkWrite(operations) {
          let upsertedCount = 0;
          for (const { updateOne: op } of operations) {
            const existed = rows[name].some((row) => match(row, op.filter));
            await this.updateOne(op.filter, op.update, { upsert: op.upsert });
            if (!existed && op.upsert) upsertedCount++;
          }
          return { upsertedCount };
        },
      };
    },
  };
  return { db, rows, state };
}
