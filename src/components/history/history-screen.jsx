"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { usePaginatedResource } from "@/lib/client/use-paginated-resource";
import { formatDate, levels } from "@/lib/client/constants";
import { foundIn } from "@/lib/shared/text-match";
import {
  AdminSearchCard,
  AdminSearchToggleButton,
} from "@/components/admin/admin-list-chrome";
import { useSearchPanel } from "@/lib/client/use-search-panel";
import { pick } from "@/lib/shared/i18n";

const NO_FILTER = { search: "", level: "", sessionMode: "" };

/** The server filters saved attempts; this does it for the ones kept here. */
const matches = (entry, { search, level, sessionMode }) =>
  (!level || entry.level === level) &&
  (!sessionMode ||
    (entry.sessionMode === "exam") === (sessionMode === "exam")) &&
  foundIn([entry.title, entry.level], search);

export function HistoryScreen() {
  const { connected, history, navigate, persistHistory, busy, lang } =
    useTrainer();
  const panel = useSearchPanel(NO_FILTER);
  const resource = usePaginatedResource("/api/history", panel.applied);
  const filtered = Object.values(panel.applied).some(Boolean);
  const kept = history.filter((entry) => matches(entry, panel.applied));
  const records = connected ? resource.data?.attempts || [] : kept;
  const local = kept.filter((entry) => !entry.cloud);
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
      <div className="search-head">
        <h1>
          {pick(lang, "Lịch sử ", "История ")}
          <em>{pick(lang, "làm bài.", "попыток.")}</em>
        </h1>
        <AdminSearchToggleButton {...panel.toggle} lang={lang} />
      </div>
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
      <AdminSearchCard {...panel.card} lang={lang}>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            maxLength={120}
            {...panel.field("search")}
            placeholder={pick(lang, "Tên bài đã làm…", "Название теста…")}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Trình độ", "Уровень")}</span>
          <select {...panel.field("level")}>
            <option value="">{pick(lang, "-- Tất cả --", "-- Все --")}</option>
            {levels.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Hình thức", "Режим")}</span>
          <select {...panel.field("sessionMode")}>
            <option value="">{pick(lang, "-- Tất cả --", "-- Все --")}</option>
            <option value="practice">
              {pick(lang, "Luyện tập", "Тренировка")}
            </option>
            <option value="exam">{pick(lang, "Thi", "Экзамен")}</option>
          </select>
        </label>
      </AdminSearchCard>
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
      {resource.loading && !resource.data && (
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
                {filtered
                  ? pick(
                      lang,
                      "Không có bài làm nào khớp",
                      "Подходящих попыток не найдено",
                    )
                  : pick(
                      lang,
                      "Chưa có bài làm đã hoàn thành",
                      "Завершённых попыток пока нет",
                    )}
              </h2>
              <p>
                {filtered
                  ? pick(
                      lang,
                      "Thử từ khóa ngắn hơn hoặc bấm “Đặt lại” trong khung tìm kiếm.",
                      "Сократите запрос или нажмите «Сбросить» в панели поиска.",
                    )
                  : pick(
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
