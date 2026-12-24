import "server-only";
import { backend } from "./backend.mjs";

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
