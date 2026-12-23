"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { SessionModeControls } from "@/components/ui/session-mode-controls";
import { Pagination } from "@/components/ui/pagination";
import { usePaginatedResource } from "@/lib/client/use-paginated-resource";
import { profiles, exerciseTypes } from "@/lib/shared/exercise-types";
import { formatDate } from "@/lib/client/constants";

export function LibraryScreen() {
  const {
    settings,
    updateSettings: trainerUpdate,
    connected,
    start,
    navigate,
    api,
    busy,
    error,
    run,
    databaseSettings,
    canCreate,
  } = useTrainer();
  const resource = usePaginatedResource("/api/exams");
  const disabled = busy || resource.loading;
  async function seed() {
    await run(async () => {
      await api("/api/exams/seed", {});
      resource.refresh();
    });
  }
  async function seedSkills() {
    await run(async () => {
      await api("/api/exams/seed-skills", {});
      resource.refresh();
    });
  }
  return (
    <>
      <div className="eyebrow">LUYỆN LẠI KHÔNG CẦN AI RA ĐỀ</div>
      <h1>
        Kho đề <em>đã lưu.</em>
      </h1>
      <p className="lead">
        Chọn một đề để luyện toàn bộ số câu. Ngày tạo hiển thị theo giờ Việt
        Nam.
      </p>
      {!connected ? (
        <section className="panel empty">
          <h2>Kết nối MongoDB để mở kho đề</h2>
          <button className="primary" onClick={databaseSettings}>
            Kết nối MongoDB
          </button>
        </section>
      ) : (
        <>
          <SessionModeControls />
          <label className="field-label" htmlFor="library-profile">
            Kỹ năng cho đề ngẫu nhiên
          </label>
          <div className="select-wrap">
            <select
              id="library-profile"
              value={settings.profile}
              onChange={(e) => trainerUpdate({ profile: e.target.value })}
            >
              {Object.entries(profiles).map(([value, p]) => (
                <option value={value} key={value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="result-actions">
            <button
              className="secondary"
              disabled={disabled}
              onClick={() => navigate("/portal")}
            >
              Quay lại thiết kế buổi luyện
            </button>
            <button
              className="secondary"
              disabled={disabled}
              onClick={() => start({ random: true })}
            >
              Đề ngẫu nhiên · {settings.level} · {settings.count} câu
            </button>
            {canCreate && (
              <>
                <button
                  className="primary"
                  disabled={disabled}
                  onClick={seedSkills}
                >
                  Thêm 6 đề bốn kỹ năng · 300 câu
                </button>
                <button
                  className="secondary"
                  disabled={disabled}
                  onClick={seed}
                >
                  Thêm 6 đề mẫu vào kho
                </button>
              </>
            )}
            <button
              className="secondary"
              disabled={disabled}
              onClick={resource.refresh}
            >
              Làm mới danh sách
            </button>
          </div>
          {(error || resource.error) && (
            <div className="error" role="alert">
              {error || resource.error}
            </div>
          )}
          {resource.loading ? (
            <p role="status">Đang tải danh sách đề…</p>
          ) : resource.data?.exams.length ? (
            <div className="history-list">
              {resource.data.exams.map((entry) => (
                <article className="panel history-row" key={entry.id}>
                  <div>
                    <h3>{entry.title}</h3>
                    <p className="tiny">
                      {(entry.types || [])
                        .map((type) => exerciseTypes[type]?.label || type)
                        .join(" · ")}
                    </p>
                    <p>
                      {entry.count} câu · Ngày tạo:{" "}
                      {formatDate(entry.createdAt)}
                    </p>
                  </div>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => start({ examId: entry.id })}
                    aria-label={`Luyện đề ${entry.title}, ${entry.count} câu`}
                  >
                    Luyện đề này
                  </button>
                </article>
              ))}
            </div>
          ) : (
            !resource.error && (
              <section className="panel empty">
                <h2>Chưa có đề nào được lưu</h2>
                <p>
                  {canCreate
                    ? "Nhấn “Thêm 6 đề mẫu vào kho” để luyện ngay, hoặc quay lại và chọn “Tạo đề mới bằng AI”."
                    : "Người ra đề chưa thêm đề phù hợp. Bạn có thể luyện bộ bài mẫu ở trang chủ."}
                </p>
              </section>
            )
          )}
          <Pagination
            page={resource.page}
            hasMore={resource.data?.hasMore}
            disabled={disabled}
            onChange={resource.setPage}
          />
        </>
      )}
    </>
  );
}
