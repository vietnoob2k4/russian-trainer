import "server-only";
import { backend } from "./backend.mjs";
import { clientAddress } from "./http/client-address.mjs";

export { clientAddress };

export function handleRequest(request) {
  return backend.fetch(request, clientAddress(request));
}

export function getBlogStore() {
  return backend.getBlogStore();
}
