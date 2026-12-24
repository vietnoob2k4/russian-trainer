// In-memory implementation of just the MongoDB operations used by the app.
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
    chat_conversations: [],
    chat_messages: [],
  };
  const state = { readError: false, writeError: false, failWritesTo: null };
  const get = (doc, key) =>
    key.split(".").reduce((value, part) => value?.[part], doc);
  const match = (doc, query) =>
    Object.entries(query).every(([key, value]) =>
      key === "$and"
        ? value.every((item) => match(doc, item))
        : key === "$or"
          ? value.some((item) => match(doc, item))
          : value && typeof value === "object" && !(value instanceof Date)
            ? "$exists" in value
              ? value.$exists
                ? get(doc, key) !== undefined
                : get(doc, key) === undefined
              : "$ne" in value
                ? get(doc, key) !== value.$ne
                : "$regex" in value
                  ? new RegExp(value.$regex, value.$options).test(
                      get(doc, key) || "",
                    )
                  : "$gte" in value
                    ? get(doc, key) >= value.$gte
                    : "$lt" in value
                      ? get(doc, key) < value.$lt
                      : value.$in.includes(get(doc, key))
            : Array.isArray(get(doc, key))
              ? get(doc, key).includes(value)
              : get(doc, key) === value,
    );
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
          let row = rows[name].find((row) => match(row, query));
          if (!row && options.upsert) {
            row = structuredClone({ ...query, ...update.$setOnInsert });
            rows[name].push(row);
          }
          if (row) {
            const put = (path, change) => {
              const parts = path.split(".");
              const key = parts.pop();
              const parent = parts.reduce((o, part) => (o[part] ??= {}), row);
              parent[key] = change(parent[key]);
            };
            for (const [path, value] of Object.entries(update.$set || {}))
              put(path, () => structuredClone(value));
            for (const [path, value] of Object.entries(update.$inc || {}))
              put(path, (old = 0) => old + value);
            for (const key of Object.keys(update.$unset || {})) delete row[key];
          }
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
              const selected = rows[name].filter((row) =>
                match(row, pipeline[0].$match),
              );
              for (let i = selected.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [selected[i], selected[j]] = [selected[j], selected[i]];
              }
              return structuredClone(
                selected.slice(0, pipeline[1].$sample.size),
              );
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
