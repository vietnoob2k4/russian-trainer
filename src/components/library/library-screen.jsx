"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { SessionModeControls } from "@/components/ui/session-mode-controls";
import { Pagination } from "@/components/ui/pagination";
import { usePaginatedResource } from "@/lib/client/use-paginated-resource";
import { profiles } from "@/lib/shared/exercise-types";
import { formatDate, levels } from "@/lib/client/constants";
import {
  AdminSearchCard,
  AdminSearchToggleButton,
} from "@/components/admin/admin-list-chrome";
import { useSearchPanel } from "@/lib/client/use-search-panel";
import { exerciseTypeLabel, pick, profileLabel } from "@/lib/shared/i18n";

const NO_FILTER = { search: "", level: "", profile: "" };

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
    can,
    lang,
  } = useTrainer();
  const panel = useSearchPanel(NO_FILTER);
  const resource = usePaginatedResource("/api/exams", panel.applied);
  const filtered = Object.values(panel.applied).some(Boolean);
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
      <div className="eyebrow">
        {pick(
          lang,
          "LUYỆN LẠI KHÔNG CẦN AI RA ĐỀ",
          "ПОВТОРЕНИЕ БЕЗ ГЕНЕРАЦИИ ИИ",
        )}
      </div>
      <h1>
        {pick(lang, "Kho đề ", "Банк ")}
        <em>{pick(lang, "đã lưu.", "готовых тестов.")}</em>
      </h1>
      <p className="lead">
        {pick(
          lang,
          "Chọn một đề để luyện toàn bộ số câu. Ngày tạo hiển thị theo giờ Việt Nam.",
          "Выберите вариант, чтобы пройти все задания. Дата создания указана по времени Вьетнама.",
        )}
      </p>
      {!connected ? (
        <section className="panel empty">
          <h2>
            {pick(
              lang,
              "Kết nối MongoDB để mở kho đề",
              "Подключите MongoDB, чтобы открыть банк тестов",
            )}
          </h2>
          <button className="primary" onClick={databaseSettings}>
            {pick(lang, "Kết nối MongoDB", "Подключить MongoDB")}
          </button>
        </section>
      ) : (
        <>
          <SessionModeControls />
          <label className="field-label" htmlFor="library-profile">
            {pick(
              lang,
              "Kỹ năng cho đề ngẫu nhiên",
              "Профиль для случайного варианта",
            )}
          </label>
          <div className="select-wrap">
            <select
              id="library-profile"
              value={settings.profile}
              onChange={(e) => trainerUpdate({ profile: e.target.value })}
            >
              {Object.keys(profiles).map((value) => (
                <option value={value} key={value}>
                  {profileLabel(value, lang)}
                </option>
              ))}
            </select>
          </div>
          <div className="result-actions">
            <button
              className="secondary"
              disabled={disabled}
              onClick={() => navigate("/practice")}
            >
              {pick(
                lang,
                "Quay lại thiết kế buổi luyện",
                "Назад к настройке занятия",
              )}
            </button>
            <button
              className="secondary"
              disabled={disabled}
              onClick={() => start({ random: true })}
            >
              {pick(
                lang,
                `Đề ngẫu nhiên · ${settings.level} · ${settings.count} câu`,
                `Случайный тест · ${settings.level} · ${settings.count} вопр.`,
              )}
            </button>
            {can("EXAM_SEED") && (
              <>
                <button
                  className="primary"
                  disabled={disabled}
                  onClick={seedSkills}
                >
                  {pick(
                    lang,
                    "Thêm 6 đề bốn kỹ năng · 300 câu",
                    "Добавить 6 тестов (4 навыка · 300 вопр.)",
                  )}
                </button>
                <button
                  className="secondary"
                  disabled={disabled}
                  onClick={seed}
                >
                  {pick(
                    lang,
                    "Thêm 6 đề mẫu vào kho",
                    "Добавить 6 шаблонных тестов",
                  )}
                </button>
              </>
            )}
            <button
              className="secondary"
              disabled={disabled}
              onClick={resource.refresh}
            >
              {pick(lang, "Làm mới danh sách", "Обновить список")}
            </button>
          </div>
          <div className="search-head">
            <h2>{pick(lang, "Các đề đã lưu", "Сохранённые тесты")}</h2>
            <AdminSearchToggleButton {...panel.toggle} lang={lang} />
          </div>
          <AdminSearchCard {...panel.card} lang={lang}>
            <label className="admin-horiz-field">
              <span>{pick(lang, "Từ khóa", "Поиск")}</span>
              <input
                type="search"
                maxLength={120}
                {...panel.field("search")}
                placeholder={pick(lang, "Tên đề, chủ đề…", "Название, тема…")}
              />
            </label>
            <label className="admin-horiz-field">
              <span>{pick(lang, "Trình độ", "Уровень")}</span>
              <select {...panel.field("level")}>
                <option value="">
                  {pick(lang, "-- Tất cả --", "-- Все --")}
                </option>
                {levels.map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </select>
            </label>
            <label className="admin-horiz-field">
              <span>{pick(lang, "Kỹ năng", "Навык")}</span>
              <select {...panel.field("profile")}>
                <option value="">
                  {pick(lang, "-- Tất cả --", "-- Все --")}
                </option>
                {Object.keys(profiles).map((value) => (
                  <option value={value} key={value}>
                    {profileLabel(value, lang)}
                  </option>
                ))}
              </select>
            </label>
          </AdminSearchCard>
          {(error || resource.error) && (
            <div className="error" role="alert">
              {error || resource.error}
            </div>
          )}
          {resource.loading && !resource.data ? (
            <p role="status">
              {pick(lang, "Đang tải danh sách đề…", "Загружаем список тестов…")}
            </p>
          ) : resource.data?.exams.length ? (
            <div className="history-list" aria-busy={resource.loading}>
              {resource.data.exams.map((entry) => (
                <article className="panel history-row" key={entry.id}>
                  <div>
                    <h3>{entry.title}</h3>
                    <p className="tiny">
                      {(entry.types || [])
                        .map((type) => exerciseTypeLabel(type, lang))
                        .join(" · ")}
                    </p>
                    <p>
                      {pick(lang, `${entry.count} câu`, `${entry.count} вопр.`)}{" "}
                      · {pick(lang, "Ngày tạo:", "Создано:")}{" "}
                      {formatDate(entry.createdAt, lang)}
                    </p>
                  </div>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => start({ examId: entry.id })}
                    aria-label={pick(
                      lang,
                      `Luyện đề ${entry.title}, ${entry.count} câu`,
                      `Пройти тест ${entry.title}, ${entry.count} вопросов`,
                    )}
                  >
                    {pick(lang, "Luyện đề này", "Пройти тест")}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            !resource.error &&
            (filtered ? (
              <section className="panel empty">
                <h2>
                  {pick(
                    lang,
                    "Không có đề nào khớp",
                    "Подходящих тестов не найдено",
                  )}
                </h2>
                <p>
                  {pick(
                    lang,
                    "Thử từ khóa ngắn hơn hoặc bấm “Đặt lại” trong khung tìm kiếm.",
                    "Сократите запрос или нажмите «Сбросить» в панели поиска.",
                  )}
                </p>
              </section>
            ) : (
              <section className="panel empty">
                <h2>
                  {pick(
                    lang,
                    "Chưa có đề nào được lưu",
                    "Сохранённых тестов пока нет",
                  )}
                </h2>
                <p>
                  {can("EXAM_SEED")
                    ? pick(
                        lang,
                        "Nhấn “Thêm 6 đề mẫu vào kho” để luyện ngay, hoặc quay lại và chọn “Tạo đề mới bằng AI”.",
                        "Нажмите «Добавить 6 шаблонных тестов» или вернитесь и создайте вариант с помощью ИИ.",
                      )
                    : pick(
                        lang,
                        "Người ra đề chưa thêm đề phù hợp. Bạn có thể luyện bộ bài mẫu ở trang chủ.",
                        "Составитель ещё не добавил подходящий тест. Вы можете пройти базовый набор на главной.",
                      )}
                </p>
              </section>
            ))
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
