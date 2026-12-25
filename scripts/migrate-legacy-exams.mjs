import { loadAppSettings } from "../src/lib/server/config/app-settings.mjs";
import { connectDatabase } from "../src/lib/server/db/database.mjs";

const settings = loadAppSettings();
if (!settings.username || !settings.password) {
  console.error(
    settings.configurationError ||
      "Thiếu MONGODB_USERNAME / MONGODB_PASSWORD để chạy chuyển đổi đề cũ.",
  );
  process.exit(1);
}

const connection = await connectDatabase(settings.username, settings.password);
try {
  const result = await connection.store.migrateLegacyExams();
  console.log(`[russo] Đã chuyển đổi ${result.migratedExams} đề cũ.`);
} finally {
  await connection.close();
}
