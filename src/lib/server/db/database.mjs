import { MongoClient } from "mongodb";
import { questionContentOf, questionRevisionId } from "./question-hash.mjs";
import { createExamStore } from "./exam-store.mjs";
import { createStores } from "./stores.mjs";

export { createExamStore, createStores, questionContentOf, questionRevisionId };

export const CLUSTER =
  process.env.MONGODB_HOST || "cluster0.48ebnyh.mongodb.net";
export const DATABASE = process.env.MONGODB_DB || "russian_trainer";

export async function connectDatabase(username, password) {
  // Use driver auth options so special characters in credentials never enter a URI.
  const client = new MongoClient(
    `mongodb+srv://${CLUSTER}/?retryWrites=true&w=majority`,
    {
      auth: { username, password },
      authSource: "admin",
      appName: "Russo",
      maxPoolSize: 25,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 20000,
    },
  );
  try {
    await client.connect();
    const db = client.db(DATABASE);
    await db.command({ ping: 1 });
    const stores = createStores(db, {
      namespace: username,
      migrateOnInit: false,
    });
    await stores.initialize();
    const { initialize: _init, ...connection } = stores;
    return {
      ...connection,
      close: () => client.close(),
    };
  } catch {
    await client.close().catch(() => {});
    // Driver errors can contain connection details; never forward them to the browser/logs.
    throw new Error(
      "Không kết nối được MongoDB. Kiểm tra username, password, quyền readWrite trên russian_trainer và IP trong Atlas Network Access.",
    );
  }
}
