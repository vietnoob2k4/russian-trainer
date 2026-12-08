import { readFileSync } from "node:fs";
import path from "node:path";

// Imported only by the server runtime. Never serialize this object to the client.
export function loadAppSettings(root = process.cwd()) {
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
    return {
      configurationError:
        error.code === "ENOENT"
          ? "Chưa có appsettings.local.json. Tạo file từ appsettings.example.json rồi khởi động lại app."
          : "Không đọc được appsettings.local.json. Kiểm tra định dạng JSON rồi khởi động lại app.",
    };
  }
}
