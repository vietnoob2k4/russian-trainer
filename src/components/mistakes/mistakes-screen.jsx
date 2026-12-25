"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { usePaginatedResource } from "@/lib/client/use-paginated-resource";
import { useSearchPanel } from "@/lib/client/use-search-panel";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "@/components/admin/admin-list-chrome";
import { Pagination } from "@/components/ui/pagination";
import { QuestionMedia } from "@/components/exam/question-media";
import { formatDate, levels } from "@/lib/client/constants";
import { isOpen, skillLabels } from "@/lib/shared/exercise-types";
import { exerciseTypeLabel, pick, skillLabel } from "@/lib/shared/i18n";

const NO_FILTER = { search: "", level: "", skill: "" };
const SKILL_KEYS = Object.keys(skillLabels);

export function MistakesScreen() {
  const { connected, busy, start, navigate, databaseSettings, lang } =
    useTrainer();
  const chat = useChat();
  const panel = useSearchPanel(NO_FILTER);
  const resource = usePaginatedResource("/api/mistakes", panel.applied);
  const [revealAnswers, setRevealAnswers] = useState(true);
  const filtered = Object.values(panel.applied).some(Boolean);
  const data = resource.data;
  const rows = data?.mistakes || [];
  const total = data?.total ?? 0;
  const summaryTotal = data?.summary?.total ?? 0;
  const bySkill = data?.summary?.bySkill || {};
  const practiceCount = Math.min(20, Math.max(1, total));

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Ngân hàng câu sai", "Работа над ошибками")}
        badge={
          connected
            ? `${summaryTotal} ${pick(lang, "câu cần ôn", "ошибок")}`
            : ""
        }
        lang={lang}
      >
        {connected && total > 0 && (
          <button
            type="button"
            className="admin-btn-primary is-sm"
            disabled={busy}
            onClick={() =>
              start({
                mistakes: true,
                count: practiceCount,
                level: panel.applied.level,
                skill: panel.applied.skill,
              })
            }
          >
            {pick(
              lang,
              `Ôn lại ${practiceCount} câu →`,
              `Повторить ${practiceCount} →`,
            )}
          </button>
        )}
        <AdminSearchToggleButton {...panel.toggle} lang={lang} />
      </AdminListBar>

      <AdminSearchCard {...panel.card} lang={lang}>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            maxLength={120}
            {...panel.field("search")}
            placeholder={pick(
              lang,
              "Nội dung câu hỏi, đáp án, giải thích…",
              "Вопрос, ответ, разбор…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Trình độ", "Уровень")}</span>
          <select {...panel.field("level")}>
            <option value="">{pick(lang, "-- Tất cả --", "-- Все --")}</option>
            {levels.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Kỹ năng", "Навык")}</span>
          <select {...panel.field("skill")}>
            <option value="">{pick(lang, "-- Tất cả --", "-- Все --")}</option>
            {SKILL_KEYS.map((key) => (
              <option key={key} value={key}>
                {skillLabel(key, lang)}
              </option>
            ))}
          </select>
        </label>
      </AdminSearchCard>

      {!connected ? (
        <section className="panel empty">
          <h2>
            {pick(
              lang,
              "Kết nối MongoDB để xem ngân hàng câu sai",
              "Подключите MongoDB, чтобы открыть список ошибок",
            )}
          </h2>
          <p>
            {pick(
              lang,
              "Các câu bạn trả lời chưa đúng sẽ được tổng hợp tự động từ lịch sử làm bài và tự biến mất khỏi danh sách khi bạn làm đúng lại.",
              "Ошибки автоматически собираются из истории попыток и исчезают, когда вы отвечаете на вопрос верно.",
            )}
          </p>
          <button type="button" className="primary" onClick={databaseSettings}>
            {pick(lang, "Kết nối MongoDB", "Подключить MongoDB")}
          </button>
        </section>
      ) : (
        <>
          {summaryTotal > 0 && (
            <section className="panel mistakes-toolbar">
              <div className="mistakes-skill-chips">
                <button
                  type="button"
                  className={`mistakes-chip${!panel.applied.skill ? " active" : ""}`}
                  onClick={() =>
                    panel.field("skill").onChange({ target: { value: "" } })
                  }
                >
                  {pick(lang, "Tất cả", "Все")} · {summaryTotal}
                </button>
                {SKILL_KEYS.filter((key) => bySkill[key] > 0).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`mistakes-chip${panel.applied.skill === key ? " active" : ""}`}
                    onClick={() =>
                      panel.field("skill").onChange({ target: { value: key } })
                    }
                  >
                    {skillLabel(key, lang)} · {bySkill[key]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() => setRevealAnswers((v) => !v)}
              >
                {revealAnswers
                  ? pick(lang, "Ẩn đáp án (tự nhẩm)", "Скрыть ответы")
                  : pick(lang, "Hiện đáp án", "Показать ответы")}
              </button>
            </section>
          )}

          {resource.error && (
            <div className="error" role="alert">
              {resource.error}
            </div>
          )}

          {resource.loading && !data ? (
            <section className="panel empty" aria-busy="true">
              <p>
                {pick(
                  lang,
                  "Đang tổng hợp các câu cần ôn…",
                  "Собираем вопросы для повторения…",
                )}
              </p>
            </section>
          ) : !rows.length ? (
            <section className="panel empty">
              <h2>
                {filtered
                  ? pick(
                      lang,
                      "Không có câu sai nào khớp bộ lọc",
                      "Нет ошибок по заданному фильтру",
                    )
                  : pick(
                      lang,
                      "Tuyệt vời! Bạn chưa có câu sai cần ôn",
                      "Отлично! Ошибок для повторения пока нет",
                    )}
              </h2>
              <p>
                {filtered
                  ? pick(
                      lang,
                      "Thử bỏ bớt điều kiện lọc để xem toàn bộ câu cần ôn.",
                      "Сбросьте фильтры, чтобы увидеть все вопросы.",
                    )
                  : pick(
                      lang,
                      "Hoàn thành một bài luyện tập; mọi câu dưới 100 điểm sẽ tự động xuất hiện ở đây để bạn ôn lại mà không tốn lượt AI.",
                      "Пройдите тренировку — все вопросы с баллом ниже 100 появятся здесь для бесплатного повторения.",
                    )}
              </p>
              <button
                type="button"
                className="primary"
                onClick={() => navigate("/practice")}
              >
                {pick(lang, "Thiết kế buổi luyện tập", "Перейти к тренировке")}
              </button>
            </section>
          ) : (
            <>
              <div className="mistakes-list">
                {rows.map((item) => (
                  <article className="panel review-card" key={item.id}>
                    <div className="review-head">
                      <span>
                        <span className="admin-chip">{item.level}</span>{" "}
                        {skillLabel(item.skill, lang)} ·{" "}
                        {exerciseTypeLabel(item.type, lang)}
                      </span>
                      <span className="negative">
                        {pick(
                          lang,
                          `Sai ${item.wrongCount} lần`,
                          `Ошибок: ${item.wrongCount}`,
                        )}{" "}
                        · {Math.round(item.lastScore)}/100
                      </span>
                    </div>
                    {item.context && (
                      <details>
                        <summary className="tiny">
                          {pick(lang, "Xem ngữ liệu", "Показать текст")}
                        </summary>
                        <div className="context" lang="ru">
                          {item.context}
                        </div>
                      </details>
                    )}
                    <h3 lang="ru">{item.prompt}</h3>
                    <QuestionMedia question={item} />
                    <div className="answer-review bad">
                      <strong>
                        {pick(lang, "Lần gần nhất:", "Ваш ответ:")}
                      </strong>{" "}
                      <span lang="ru">
                        {item.studentAnswer ||
                          pick(lang, "(Bỏ trống)", "(Пусто)")}
                      </span>
                    </div>
                    {revealAnswers ? (
                      <>
                        <div className="answer-review good">
                          <strong>
                            {isOpen(item)
                              ? pick(lang, "Gợi ý / mẫu", "Образец")
                              : pick(lang, "Đáp án đúng", "Правильный ответ")}
                            :
                          </strong>{" "}
                          <span lang="ru">{item.correction}</span>
                        </div>
                        {item.feedback && (
                          <p className="explanation">{item.feedback}</p>
                        )}
                      </>
                    ) : (
                      <details className="mistakes-reveal">
                        <summary className="tiny">
                          {pick(
                            lang,
                            "Xem đáp án & giải thích",
                            "Показать ответ",
                          )}
                        </summary>
                        <div className="answer-review good">
                          <strong>
                            {isOpen(item)
                              ? pick(lang, "Gợi ý / mẫu", "Образец")
                              : pick(lang, "Đáp án đúng", "Правильный ответ")}
                            :
                          </strong>{" "}
                          <span lang="ru">{item.correction}</span>
                        </div>
                        {item.feedback && (
                          <p className="explanation">{item.feedback}</p>
                        )}
                      </details>
                    )}
                    <div className="mistakes-card-foot">
                      <span className="tiny">
                        {item.examTitle} · {formatDate(item.completedAt, lang)}
                      </span>
                      <div className="cls-row-actions">
                        <button
                          type="button"
                          className="secondary"
                          onClick={() =>
                            navigate(
                              `/history/${encodeURIComponent(item.attemptId)}`,
                            )
                          }
                        >
                          {pick(lang, "Mở bài làm", "Открыть тест")}
                        </button>
                        {chat.enabled && item.attemptId && (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() =>
                              chat.askAbout({
                                attemptId: item.attemptId,
                                index: item.questionIndex ?? 0,
                                prompt: item.prompt,
                              })
                            }
                          >
                            {pick(
                              lang,
                              "Hỏi giáo viên",
                              "Спросить преподавателя",
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <Pagination
                offset={resource.offset}
                hasMore={data.hasMore}
                loading={resource.loading}
                onPage={resource.load}
                label={pick(lang, "Trang câu sai", "Страница ошибок")}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
