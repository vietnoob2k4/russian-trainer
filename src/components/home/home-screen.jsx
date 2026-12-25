"use client";

import { profiles } from "@/lib/shared/exercise-types";
import { useTrainer } from "@/providers/trainer-provider";
import { SessionModeControls } from "@/components/ui/session-mode-controls";
import {
  descriptions,
  levels,
  levelNames,
  topics,
} from "@/lib/client/constants";
import {
  exerciseTypeLabel,
  levelDescriptionsRu,
  levelNamesRu,
  pick,
  profileLabel,
  topicLabel,
} from "@/lib/shared/i18n";

export function HomeScreen() {
  const {
    settings,
    updateSettings,
    history,
    status,
    connected,
    busy,
    error,
    start,
    can,
    lang,
  } = useTrainer();
  const scoredHistory = history.filter((x) => Number.isFinite(x.score));
  const average = scoredHistory.length
    ? Math.round(
        scoredHistory.reduce((sum, x) => sum + x.score, 0) /
          scoredHistory.length,
      )
    : 0;
  return (
    <>
      <div className="eyebrow">РУССКИЙ КАЖДЫЙ ДЕНЬ</div>
      <div className="title-row">
        <div>
          <h1>
            {pick(
              lang,
              <>
                Một chút tiếng Nga.
                <br />
                Một ngày <em>tiến bộ hơn.</em>
              </>,
              <>
                Немного русского языка.
                <br />
                Каждый день <em>увереннее.</em>
              </>,
            )}
          </h1>
          <p className="lead">
            {pick(
              lang,
              "Luyện nghe, nói, đọc, viết với nhiều dạng bài và hiểu rõ từng lỗi sai.",
              "Практикуйте аудирование, речь, чтение и письмо с разбором каждой ошибки.",
            )}
          </p>
        </div>
      </div>
      <div className="stats">
        {[
          [
            "▤",
            history.length,
            pick(lang, "Bài đã hoàn thành", "Пройдено тестов"),
          ],
          [
            "◎",
            `${average} / 100`,
            pick(lang, "Điểm trung bình", "Средний балл"),
          ],
          [
            "✧",
            new Set(
              history
                .map((x) => x.day || String(x.date || "").slice(0, 10))
                .filter(Boolean),
            ).size,
            pick(lang, "Ngày đã luyện tập", "Дней с практикой"),
          ],
        ].map(([icon, value, label]) => (
          <div className="stat" key={label}>
            <span className="stat-icon">{icon}</span>
            <div>
              <strong>{value}</strong>
              <small>{label}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="practice-grid">
        <section className="panel">
          <div className="panel-header">
            <span className="panel-index">✎</span>
            <div>
              <h2>
                {pick(lang, "Thiết kế buổi luyện của bạn", "Настройка занятия")}
              </h2>
              <p>
                {pick(
                  lang,
                  "30–50 câu để luyện tập và củng cố kiến thức.",
                  "30–50 заданий для практики и закрепления материала.",
                )}
              </p>
            </div>
          </div>
          <fieldset disabled={busy} className="form-content">
            <SessionModeControls />
            <label className="field-label" htmlFor="profile">
              {pick(
                lang,
                "Bạn muốn rèn kỹ năng nào?",
                "Какой навык хотите развивать?",
              )}
            </label>
            <div className="select-wrap">
              <select
                id="profile"
                value={settings.profile}
                onChange={(event) =>
                  updateSettings({ profile: event.target.value })
                }
              >
                {Object.keys(profiles).map((value) => (
                  <option value={value} key={value}>
                    {profileLabel(value, lang)}
                  </option>
                ))}
              </select>
            </div>
            <p className="tiny">
              {profiles[settings.profile].types
                .map((type) => exerciseTypeLabel(type, lang))
                .join(" · ")}
            </p>
            {settings.mode === "sample" &&
              settings.profile !== "mixed" &&
              settings.profile !== "choice" && (
                <p className="status-note">
                  {pick(
                    lang,
                    "Bộ mẫu toàn diện có đủ 30–50 câu. Với đề chuyên kỹ năng, dùng AI & kho đề để chọn hoặc tạo đề mới.",
                    "В базовом шаблоне 30–50 вопросов. Для профильных навыков откройте «ИИ и база тестов».",
                  )}
                </p>
              )}

            <span className="field-label">
              {pick(lang, "Trình độ của bạn ", "Ваш уровень ")}
              <span>{pick(lang, "· Theo khung CEFR", "· По шкале CEFR")}</span>
            </span>
            <div
              className="level-grid"
              role="group"
              aria-label={pick(lang, "Trình độ", "Уровень")}
            >
              {levels.map((level, i) => (
                <button
                  key={level}
                  className={`level ${settings.level === level ? "selected" : ""}`}
                  aria-pressed={settings.level === level}
                  onClick={() => updateSettings({ level })}
                >
                  <b>{level}</b>
                  <small>
                    {lang === "ru" ? levelNamesRu[i] : levelNames[i]}
                  </small>
                </button>
              ))}
            </div>
            <p className="level-description">
              {lang === "ru"
                ? levelDescriptionsRu[settings.level]
                : descriptions[settings.level]}
            </p>
            <span className="field-label">
              {pick(lang, "Ai ra đề cho bạn?", "Источник заданий")}
            </span>
            <div
              className="mode-choices"
              role="group"
              aria-label={pick(lang, "Nguồn ra đề", "Источник заданий")}
            >
              {[
                ["sample", pick(lang, "▤ Bộ bài mẫu", "▤ Базовый набор")],
                ["ai", pick(lang, "✧ AI & kho đề", "✧ ИИ и база тестов")],
              ].map(([mode, label]) => (
                <button
                  key={mode}
                  className={`mode ${settings.mode === mode ? "selected" : ""}`}
                  aria-pressed={settings.mode === mode}
                  onClick={() =>
                    updateSettings({
                      mode,
                      ...(mode === "sample" ? { topic: "Tổng hợp" } : {}),
                    })
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="fields-row">
              <div>
                <label className="field-label" htmlFor="topic">
                  {pick(lang, "Chủ đề luyện tập", "Тема занятия")}
                </label>
                <div className="select-wrap">
                  <select
                    id="topic"
                    disabled={settings.mode === "sample"}
                    value={settings.topic}
                    onChange={(e) => updateSettings({ topic: e.target.value })}
                  >
                    {topics.map((topic) => (
                      <option key={topic} value={topic}>
                        {topicLabel(topic, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="count">
                  {pick(lang, "Số câu hỏi", "Количество заданий")}
                </label>
                <div className="select-wrap">
                  <select
                    id="count"
                    value={settings.count}
                    onChange={(e) =>
                      updateSettings({ count: Number(e.target.value) })
                    }
                  >
                    {[10, 30, 40, 50].map((count) => (
                      <option key={count} value={count}>
                        {count === 10
                          ? pick(
                              lang,
                              "10 câu · Ôn nhanh",
                              "10 вопросов · Быстро",
                            )
                          : pick(lang, `${count} câu`, `${count} вопросов`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="hint-setting">
              <div>
                <strong>
                  {pick(lang, "Cho phép gợi ý", "Разрешить подсказки")}
                </strong>
                <p>
                  {pick(
                    lang,
                    "Bấm xem gợi ý khi cần, không hiện ngay đáp án.",
                    "Открывайте подсказку при необходимости, ответ не раскрывается сразу.",
                  )}
                </p>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  aria-label={pick(
                    lang,
                    "Cho phép gợi ý",
                    "Разрешить подсказки",
                  )}
                  checked={
                    settings.hints && settings.sessionMode === "practice"
                  }
                  disabled={settings.sessionMode === "exam"}
                  onChange={(e) => updateSettings({ hints: e.target.checked })}
                />
                <span className="switch-track" />
              </label>
            </div>
            <div className="status-note">
              {settings.mode === "sample"
                ? pick(
                    lang,
                    "Bài mẫu được chấm theo đáp án cố định. Chọn AI & kho đề để tái sử dụng đề đã lưu.",
                    "Шаблонный тест проверяется по готовым ответам. Для базы вариантов выберите «ИИ и база тестов».",
                  )
                : connected
                  ? pick(
                      lang,
                      "Đã kết nối MongoDB · Luyện đề đã lưu không gọi AI ra đề.",
                      "MongoDB подключена · Сохранённые тесты открываются без повторного вызова ИИ.",
                    )
                  : pick(
                      lang,
                      "Kết nối MongoDB để lưu và tái sử dụng đề AI.",
                      "Подключите MongoDB, чтобы сохранять и повторно открывать тесты.",
                    )}
            </div>
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
          </fieldset>
          <div className="form-bottom">
            <button
              className="primary full"
              disabled={busy}
              onClick={() => start()}
            >
              {busy
                ? pick(lang, "Đang chuẩn bị đề…", "Готовим задания…")
                : settings.mode === "ai"
                  ? pick(lang, "Luyện đề đã lưu", "Открыть банк тестов")
                  : pick(lang, "Bắt đầu luyện tập", "Начать тренировку")}
            </button>
            <button
              className="secondary full spaced"
              disabled={busy}
              onClick={() => start({ random: true })}
            >
              {pick(
                lang,
                "Đề ngẫu nhiên · Không gọi AI ra đề",
                "Случайный вариант · Без вызова ИИ",
              )}
            </button>
            {settings.mode === "ai" && can("EXAM_GENERATE") && (
              <button
                className="secondary full spaced"
                disabled={busy || !status?.ai}
                onClick={() => start({ fresh: true })}
              >
                {pick(lang, "Tạo đề mới bằng AI", "Сгенерировать тест с ИИ")}
              </button>
            )}
            <p className="button-note">
              {can("EXAM_GENERATE")
                ? pick(
                    lang,
                    "Chỉ nút tạo mới dùng AI ra đề và tự lưu đề vào MongoDB.",
                    "Только кнопка генерации вызывает ИИ и сохраняет новый тест в MongoDB.",
                  )
                : pick(
                    lang,
                    "Chọn đề có sẵn hoặc đề ngẫu nhiên từ kho chung. Người ra đề sẽ bổ sung đề mới.",
                    "Выберите готовый или случайный тест из общей базы. Новые варианты добавляет составитель.",
                  )}
            </p>
          </div>
        </section>
        <aside className="practice-aside">
          <div className="coach-card">
            <div className="coach-monogram" aria-hidden="true">
              Я
            </div>
            <span className="eyebrow">
              {pick(lang, "NGƯỜI BẠN ĐỒNG HÀNH", "НАСТАВНИК RUSSO")}
            </span>
            <h2>
              {pick(
                lang,
                <>
                  Hiểu vì sao.
                  <br />
                  Nhớ lâu hơn.
                </>,
                <>
                  Понимайте причину.
                  <br />
                  Запоминайте надолго.
                </>,
              )}
            </h2>
            <p>
              {pick(
                lang,
                "Mỗi lỗi sai là một cơ hội để hiểu tiếng Nga rõ hơn một chút.",
                "Каждая ошибка — шаг к более точному пониманию русского языка.",
              )}
            </p>
            {[
              pick(
                lang,
                "Giải thích bằng tiếng Việt",
                "Разбор полностью на русском",
              ),
              pick(lang, "Gợi ý khi bạn cần", "Подсказки по необходимости"),
              pick(
                lang,
                "Xem lại từng câu sau khi nộp",
                "Подробный разбор каждого вопроса",
              ),
            ].map((text) => (
              <div className="coach-check" key={text}>
                <span>✓</span>
                {text}
              </div>
            ))}
          </div>
          <div className="tip-card">
            <h3>✦ {pick(lang, "Một mẹo nhỏ", "Полезный совет")}</h3>
            <p>
              {pick(
                lang,
                "Hãy thử tự trả lời trước khi mở gợi ý. Đọc lý do và thử đặt một câu tương tự.",
                "Сначала попробуйте ответить самостоятельно, а затем проверьте объяснение и составьте похожую фразу.",
              )}
            </p>
            <a
              className="source-link"
              href="https://drive.google.com/drive/folders/14B7ez_Rn__QElreVctadtciuX-TMibMI"
              target="_blank"
              rel="noopener noreferrer"
            >
              ▤ {pick(lang, "Thư mục tài liệu của bạn", "Папка с материалами")}
            </a>
            <p className="notice">
              {pick(
                lang,
                "Đây là công cụ luyện tập, không phải bài thi chứng nhận CEFR.",
                "Это учебный тренажёр, не официальный сертификационный экзамен ТРКИ/CEFR.",
              )}
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
