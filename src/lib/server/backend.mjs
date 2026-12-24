import examService from "./exam/exam-service.mjs";
import { loadAppSettings } from "./config/app-settings.mjs";
import { createBackend } from "./http/api-handler.mjs";

// One backend per process: `server.mjs` and the compiled Next.js routes load
// separate copies of this module, and development reloads load more. They have
// to share database sessions, the exam encryption key and the chat sockets.
const backendKey = Symbol.for("russo.backend.v10");

export const backend = (globalThis[backendKey] ??= createBackend({
  service: examService,
  databaseSettings: loadAppSettings(),
  requireAccounts: true,
}));
