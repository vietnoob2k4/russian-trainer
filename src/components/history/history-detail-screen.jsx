"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ResultScreen } from "@/components/exam/result-screen";

export function HistoryDetailScreen({ id }) {
  const { api, connected, databaseSettings } = useTrainer();
  const [state, setState] = useState({ record: null, error: "" });
  useEffect(() => {
    if (!connected) return;
    let cancelled = false;
    setState({ record: null, error: "" });
    api("/api/history/detail", { id })
      .then((record) => {
        if (!cancelled) setState({ record, error: "" });
      })
      .catch((error) => {
        if (!cancelled) setState({ record: null, error: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [api, connected, id]);
  if (!connected)
    return (
      <section className="panel empty">
        <h2>Kết nối MongoDB để xem lại bài</h2>
        <button className="primary" onClick={databaseSettings}>
          Kết nối MongoDB
        </button>
      </section>
    );
  if (state.error)
    return (
      <div className="error" role="alert">
        {state.error}
      </div>
    );
  if (!state.record) return <p role="status">Đang tải bài làm đã lưu…</p>;
  return <ResultScreen record={state.record} />;
}
