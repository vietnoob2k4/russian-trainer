import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const DEFAULT_URL = "https://russian-trainer.onrender.com";
const rawUrl = (process.env.CAPACITOR_SERVER_URL || DEFAULT_URL).trim();

let serverUrl;
try {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Protocol must be http or https");
  }
  serverUrl = parsed.origin;
} catch {
  console.error(`Invalid CAPACITOR_SERVER_URL: ${rawUrl}`);
  process.exit(1);
}

const config = {
  appId: "vn.russo.app",
  appName: "Russo",
  webDir: "www",
  backgroundColor: "#faf5ef",
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
    androidScheme: "https",
    errorPath: "offline.html",
    allowNavigation: [new URL(serverUrl).hostname],
  },
  android: {
    backgroundColor: "#faf5ef",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

const outPath = resolve("capacitor.config.json");
writeFileSync(outPath, JSON.stringify(config, null, 2) + "\n", "utf8");
console.log(`Wrote ${outPath} -> ${serverUrl}`);
