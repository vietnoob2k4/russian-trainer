"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";

/** One page of a list. A new `filter` object starts again at the first page. */
export function usePaginatedResource(endpoint, filter) {
  const { api, connected } = useTrainer();
  const [at, setAt] = useState({ page: 0, filter });
  const page = at.filter === filter ? at.page : 0;
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ data: null, loading: false, error: "" });
  useEffect(() => {
    if (!connected) return;
    let cancelled = false;
    setState((old) => ({ ...old, loading: true, error: "" }));
    api(endpoint, { ...filter, offset: page * 20 })
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: "" });
      })
      .catch((error) => {
        if (!cancelled)
          setState({ data: null, loading: false, error: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [api, connected, endpoint, filter, page, revision]);
  return {
    ...state,
    page,
    setPage: (next) => setAt({ page: next, filter }),
    refresh: () => setRevision((x) => x + 1),
  };
}
