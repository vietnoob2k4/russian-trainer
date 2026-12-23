import "server-only";
import examService from "./exam/exam-service.mjs";
import { loadAppSettings } from "./config/app-settings.mjs";
import { createBackend } from "./http/api-handler.mjs";

// Keep database sessions and the exam encryption key across development reloads.
const runtimeKey = Symbol.for("russo.backend");
const backend = (globalThis[runtimeKey] ??= createBackend({
  service: examService,
  databaseSettings: loadAppSettings(),
  requireAccounts: true,
}));

export function handleRequest(request) {
  return backend.fetch(request);
}

export function getBlogStore() {
  return backend.getBlogStore();
}
