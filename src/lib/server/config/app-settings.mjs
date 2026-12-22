import { readFileSync } from "node:fs";
import path from "node:path";

// Imported only by the server runtime. Never serialize this object to the client.
export function loadAppSettings(root = process.cwd(), env = process.env) {
  try {
    const settings = JSON.parse(
      readFileSync(path.join(root, "appsettings.local.json"), "utf8"),
    );
    const db = settings.MongoDB;
    if (
      !db ||
      typeof db.Username !== "string" ||
      !db.Username.trim() ||
      typeof db.Password !== "string" ||
      !db.Password
    ) {
      return {
        configurationError:
          "Thiếu MongoDB.Username hoặc MongoDB.Password trong appsettings.local.json.",
      };
    }
    return { username: db.Username.trim(), password: db.Password };
  } catch (error) {
    if (
      error.code === "ENOENT" &&
      typeof env.MONGODB_USERNAME === "string" &&
      env.MONGODB_USERNAME.trim() &&
      typeof env.MONGODB_PASSWORD === "string" &&
      env.MONGODB_PASSWORD
    ) {
      return {
        username: env.MONGODB_USERNAME.trim(),
        password: env.MONGODB_PASSWORD,
      };
    }
    return {
      configurationError:
        error.code === "ENOENT"
          ? "Chưa có appsettings.local.json hoặc biến môi trường MONGODB_USERNAME / MONGODB_PASSWORD."
          : "Không đọc được appsettings.local.json. Kiểm tra định dạng JSON rồi khởi động lại app.",
    };
  }
}
