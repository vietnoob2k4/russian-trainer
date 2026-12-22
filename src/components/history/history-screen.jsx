"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { usePaginatedResource } from "@/lib/client/use-paginated-resource";
import { formatDate } from "@/lib/client/constants";

export function HistoryScreen() {
  const { connected, history, navigate, persistHistory, busy } = useTrainer();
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
                {formatDate(entry.date)} · {entry.count} câu ·{" "}
                {entry.sessionMode === "exam" ? "Thi" : "Luyện tập"}
                {entry.source === "random" ? " · Đề ngẫu nhiên" : ""} ·{" "}
                {Math.floor((entry.seconds || 0) / 60)} phút{" "}
                {(entry.seconds || 0) % 60} giây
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
                  Xem lại bài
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
      <div className="eyebrow">NHÌN LẠI ĐỂ TIẾN XA</div>
      <h1>
        Lịch sử <em>làm bài.</em>
      </h1>
      <p className="lead">
        {connected
          ? "Lưu trong MongoDB theo tài khoản đang đăng nhập. Mở lại bài để xem từng câu trả lời và giải thích."
          : "Chưa kết nối MongoDB. Các mục dưới đây là tóm tắt trên thiết bị này."}
      </p>
      {connected && (
        <div className="result-actions">
          <button
            className="secondary"
            disabled={resource.loading}
            onClick={resource.refresh}
          >
            Làm mới lịch sử
          </button>
        </div>
      )}
      {resource.loading && <p role="status">Đang tải lịch sử…</p>}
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
              <h2>Chưa có bài làm đã hoàn thành</h2>
              <p>Hoàn thành và nộp một bài để lưu kết quả tại đây.</p>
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
          <h2>Tóm tắt cũ trên thiết bị</h2>
          {summaries(local)}
          <p className="tiny">
            Các bài cũ chỉ có điểm tổng kết, chưa có chi tiết trên MongoDB.
          </p>
        </>
      )}
      {history.length > 0 && (
        <button
          className="secondary spaced"
          onClick={() => {
            if (
              window.confirm(
                "Xóa tóm tắt lịch sử trên thiết bị này? Lịch sử trong MongoDB vẫn được giữ.",
              )
            )
              persistHistory([]);
          }}
        >
          Xóa tóm tắt trên thiết bị
        </button>
      )}
    </>
  );
}
