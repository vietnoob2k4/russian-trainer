import "server-only";
import examService from "./exam/exam-service.mjs";
import { loadAppSettings } from "./config/app-settings.mjs";
import { createBackend } from "./http/api-handler.mjs";

// Keep database sessions and the exam encryption key across development reloads.
const runtimeKey = Symbol.for("russo.backend.v7");
const backend = (globalThis[runtimeKey] ??= createBackend({
  service: examService,
  databaseSettings: loadAppSettings(),
  requireAccounts: true,
}));

// Behind the hosting proxy the client address arrives in X-Forwarded-For;
// rate limits are keyed on it so one client cannot exhaust everyone's budget.
function clientAddress(request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0];
  return (
    forwarded?.trim().slice(0, 64) ||
    request.headers.get("x-real-ip")?.trim().slice(0, 64) ||
    "local"
  );
}

export function handleRequest(request) {
  return backend.fetch(request, clientAddress(request));
}

export function getBlogStore() {
  return backend.getBlogStore();
}
