"use client";

import { usePaginatedResource } from "./use-paginated-resource";
import { useSearchPanel } from "./use-search-panel";

/** Combines `useSearchPanel` + `usePaginatedResource` for admin list screens. */
export function useAdminList(endpoint, initialFilter) {
  const panel = useSearchPanel(initialFilter);
  const resource = usePaginatedResource(endpoint, panel.applied);
  return { panel, ...resource };
}
