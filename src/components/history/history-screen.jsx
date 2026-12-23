"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { usePaginatedResource } from "@/lib/client/use-paginated-resource";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";

export function HistoryScreen() {
  const { connected, history, navigate, persistHistory, busy, lang } =
    useTrainer();
  const resource = usePaginatedResource("/api/history");
  const records = connected ? resource.data?.attempts || [] : history;
  const local = history.filter((entry) => !entry.cloud);
  function summaries(entries) {
    return (
      <div className="history-list">
        {entries.map((entry, index) => (
          <article
            className="panel history-row"
            key={entry.id || `${entry.date}-${index}`}
          >
            <div>
              <h3>{entry.title}</h3>
              <p>
                {formatDate(entry.date, lang)} ·{" "}
                {pick(lang, `${entry.count} câu`, `${entry.count} вопр.`)} ·{" "}
                {entry.sessionMode === "exam"
                  ? pick(lang, "Thi", "Экзамен")
                  : pick(lang, "Luyện tập", "Тренировка")}
                {entry.source === "random"
                  ? pick(lang, " · Đề ngẫu nhiên", " · Случайный")
                  : ""}{" "}
                ·{" "}
                {pick(
                  lang,
                  `${Math.floor((entry.seconds || 0) / 60)} phút ${(entry.seconds || 0) % 60} giây`,
                  `${Math.floor((entry.seconds || 0) / 60)} мин ${(entry.seconds || 0) % 60} с`,
                )}
              </p>
            </div>
            <div className="history-actions">
              <div className="history-score">
                {entry.score ?? "—"}
                <span className="tiny">/100</span>
              </div>
              {entry.id && entry.cloud !== false && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    navigate(`/history/${encodeURIComponent(entry.id)}`)
                  }
                >
                  {pick(lang, "Xem lại bài", "Открыть разбор")}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    );
  }
  return (
    <>
      <div className="eyebrow">
        {pick(lang, "NHÌN LẠI ĐỂ TIẾN XA", "АНАЛИЗ РЕЗУЛЬТАТОВ")}
      </div>
      <h1>
        {pick(lang, "Lịch sử ", "История ")}
        <em>{pick(lang, "làm bài.", "попыток.")}</em>
      </h1>
      <p className="lead">
        {connected
          ? pick(
              lang,
              "Lưu trong MongoDB theo tài khoản đang đăng nhập. Mở lại bài để xem từng câu trả lời và giải thích.",
              "Сохранено в MongoDB для текущего аккаунта. Откройте попытку для подробного разбора ответов.",
            )
          : pick(
              lang,
              "Chưa kết nối MongoDB. Các mục dưới đây là tóm tắt trên thiết bị này.",
              "MongoDB не подключена. Ниже показаны краткие записи на этом устройстве.",
            )}
      </p>
      {connected && (
        <div className="result-actions">
          <button
            className="secondary"
            disabled={resource.loading}
            onClick={resource.refresh}
          >
            {pick(lang, "Làm mới lịch sử", "Обновить историю")}
          </button>
        </div>
      )}
      {resource.loading && (
        <p role="status">
          {pick(lang, "Đang tải lịch sử…", "Загружаем историю…")}
        </p>
      )}
      {resource.error && (
        <div className="error" role="alert">
          {resource.error}
        </div>
      )}
      {records.length
        ? summaries(records)
        : !resource.loading &&
          !resource.error && (
            <section className="panel empty">
              <h2>
                {pick(
                  lang,
                  "Chưa có bài làm đã hoàn thành",
                  "Завершённых попыток пока нет",
                )}
              </h2>
              <p>
                {pick(
                  lang,
                  "Hoàn thành và nộp một bài để lưu kết quả tại đây.",
                  "Завершите и отправьте тест, чтобы сохранить результат здесь.",
                )}
              </p>
            </section>
          )}
      {connected && (
        <Pagination
          page={resource.page}
          hasMore={resource.data?.hasMore}
          disabled={resource.loading || busy}
          onChange={resource.setPage}
        />
      )}
      {connected && resource.page === 0 && local.length > 0 && (
        <>
          <h2>
            {pick(
              lang,
              "Tóm tắt cũ trên thiết bị",
              "Локальные записи на устройстве",
            )}
          </h2>
          {summaries(local)}
          <p className="tiny">
            {pick(
              lang,
              "Các bài cũ chỉ có điểm tổng kết, chưa có chi tiết trên MongoDB.",
              "Для старых локальных записей сохранены только итоговые баллы без деталей в MongoDB.",
            )}
          </p>
        </>
      )}
      {history.length > 0 && (
        <button
          className="secondary spaced"
          onClick={() => {
            if (
              window.confirm(
                pick(
                  lang,
                  "Xóa tóm tắt lịch sử trên thiết bị này? Lịch sử trong MongoDB vẫn được giữ.",
                  "Удалить локальную сводку с этого устройства? История в MongoDB сохранится.",
                ),
              )
            )
              persistHistory([]);
          }}
        >
          {pick(lang, "Xóa tóm tắt trên thiết bị", "Очистить локальную сводку")}
        </button>
      )}
    </>
  );
}
