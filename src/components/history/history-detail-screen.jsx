"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ResultScreen } from "@/components/exam/result-screen";
import { pick } from "@/lib/shared/i18n";

export function HistoryDetailScreen({ id }) {
  const { api, connected, databaseSettings, lang } = useTrainer();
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
        <h2>
          {pick(
            lang,
            "Kết nối MongoDB để xem lại bài",
            "Подключите MongoDB для просмотра попытки",
          )}
        </h2>
        <button className="primary" onClick={databaseSettings}>
          {pick(lang, "Kết nối MongoDB", "Подключить MongoDB")}
        </button>
      </section>
    );
  if (state.error)
    return (
      <div className="error" role="alert">
        {state.error}
      </div>
    );
  if (!state.record)
    return (
      <p role="status">
        {pick(
          lang,
          "Đang tải bài làm đã lưu…",
          "Загружаем сохранённую попытку…",
        )}
      </p>
    );
  return <ResultScreen record={state.record} />;
}
