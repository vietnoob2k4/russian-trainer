import { loadAppSettings } from "../src/lib/server/config/app-settings.mjs";
import { connectDatabase } from "../src/lib/server/db/database.mjs";
import { getSeedBlogDocuments } from "../src/lib/shared/blog-seed-catalog.js";

const settings = loadAppSettings();
if (!settings.username || !settings.password) {
  console.error(
    "Missing MongoDB configuration in appsettings.local.json or env.",
  );
  process.exit(1);
}

const connection = await connectDatabase(settings.username, settings.password);
try {
  const docs = getSeedBlogDocuments();
  const result = await connection.blog.upsertSeed(docs);
  console.log(
    JSON.stringify(
      {
        seededCatalogSize: docs.length,
        newlyInserted: result.inserted,
        totalInMongoDB: result.total,
      },
      null,
      2,
    ),
  );
} finally {
  await connection.close();
}
