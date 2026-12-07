"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/components/trainer-provider";

export function usePaginatedResource(endpoint) {
  const { api, connected } = useTrainer();
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ data: null, loading: false, error: "" });
  useEffect(() => {
    if (!connected) return;
    let cancelled = false;
    setState((old) => ({ ...old, loading: true, error: "" }));
    api(endpoint, { offset: page * 20 })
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
  }, [api, connected, endpoint, page, revision]);
  return { ...state, page, setPage, refresh: () => setRevision((x) => x + 1) };
}
