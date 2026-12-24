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

function applyUpdate(row, { $setOnInsert, $unset = {}, ...update }) {
  const parentOf = (path, create) => {
    const parts = path.split(".");
    const key = parts.pop();
    const parent = parts.reduce(
      (o, part) => (create ? (o[part] ??= {}) : o?.[part]),
      row,
    );
    return [parent, key];
  };
  for (const [operator, fields] of Object.entries(update)) {
    if (!changes[operator])
      throw new Error(`The fake database has no ${operator}`);
    for (const [path, value] of Object.entries(fields)) {
      const [parent, key] = parentOf(path, operator !== "$pull");
      const next = changes[operator](parent?.[key], value);
      if (next !== undefined) parent[key] = next;
    }
  }
  for (const path of Object.keys($unset)) {
    const [parent, key] = parentOf(path, false);
    if (parent) delete parent[key];
  }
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
  const state = { readError: false, writeError: false, failWritesTo: null };
  const db = {
    collection(name) {
      return {
        async insertOne(document) {
          if (state.writeError || state.failWritesTo === name)
            throw Error("write failed");
          if (rows[name].some((row) => row._id === document._id))
            throw Object.assign(Error("duplicate key"), { code: 11000 });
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
        async createIndex() {},
        async countDocuments(query) {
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
        async findOne(query, options = {}) {
          if (state.readError) throw Error("offline");
          return structuredClone(
            rows[name]
              .filter((row) => match(row, query))
              .sort(
                (a, b) => (a.count - b.count) * (options.sort?.count || 1),
              )[0] || null,
          );
        },
        async updateOne(query, update, options = {}) {
          if (state.writeError || state.failWritesTo === name)
            throw Error("write failed");
          assertNoConflicts(update);
          let row = rows[name].find((row) => match(row, query));
          if (!row && options.upsert) {
            row = structuredClone({ ...query, ...update.$setOnInsert });
            rows[name].push(row);
          }
          if (row) applyUpdate(row, update);
          return { matchedCount: row ? 1 : 0 };
        },
        find(query) {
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
              return structuredClone(
                rows[name]
                  .filter((row) => match(row, query))
                  .sort((a, b) => {
                    for (const [key, direction] of Object.entries(sorting))
                      if (a[key] < b[key]) return -direction;
                      else if (a[key] > b[key]) return direction;
                    return 0;
                  })
                  .slice(offset, offset + limit),
              );
            },
          };
        },
        aggregate(pipeline) {
          return {
            async toArray() {
              if (state.readError) throw Error("offline");
              const {
                $match = {},
                $group,
                $sample,
              } = Object.assign({}, ...pipeline);
              const selected = rows[name].filter((row) => match(row, $match));
              if ($group) {
                const { _id, ...sums } = $group;
                const total = ({ $sum }) =>
                  selected.reduce((n, row) => n + row[$sum.slice(1)], 0);
                return selected.length
                  ? [
                      Object.fromEntries([
                        ["_id", _id],
                        ...Object.entries(sums).map(([k, v]) => [k, total(v)]),
                      ]),
                    ]
                  : [];
              }
              for (let i = selected.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [selected[i], selected[j]] = [selected[j], selected[i]];
              }
              return structuredClone(selected.slice(0, $sample.size));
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
