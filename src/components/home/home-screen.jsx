"use client";

import { profiles, exerciseTypes } from "@/lib/shared/exercise-types";
import { useTrainer } from "@/providers/trainer-provider";
import { SessionModeControls } from "@/components/ui/session-mode-controls";
import {
  descriptions,
  levels,
  levelNames,
  topics,
} from "@/lib/client/constants";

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
    canCreate,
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
            Một chút tiếng Nga.
            <br />
            Một ngày <em>tiến bộ hơn.</em>
          </h1>
          <p className="lead">
            Luyện nghe, nói, đọc, viết với nhiều dạng bài và hiểu rõ từng lỗi
            sai.
          </p>
        </div>
      </div>
      <div className="stats">
        {[
          ["▤", history.length, "Bài đã hoàn thành"],
          ["◎", `${average} / 100`, "Điểm trung bình"],
          ["✧", new Set(history.map((x) => x.day)).size, "Ngày đã luyện tập"],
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
              <h2>Thiết kế buổi luyện của bạn</h2>
              <p>30–50 câu để luyện tập và củng cố kiến thức.</p>
            </div>
          </div>
          <fieldset disabled={busy} className="form-content">
            <SessionModeControls />
            <label className="field-label" htmlFor="profile">
              Bạn muốn rèn kỹ năng nào?
            </label>
            <div className="select-wrap">
              <select
                id="profile"
                value={settings.profile}
                onChange={(event) =>
                  updateSettings({ profile: event.target.value })
                }
              >
                {Object.entries(profiles).map(([value, item]) => (
                  <option value={value} key={value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="tiny">
              {profiles[settings.profile].types
                .map((type) => exerciseTypes[type].label)
                .join(" · ")}
            </p>
            {settings.mode === "sample" &&
              settings.profile !== "mixed" &&
              settings.profile !== "choice" && (
                <p className="status-note">
                  Bộ mẫu toàn diện có đủ 30–50 câu. Với đề chuyên kỹ năng, dùng
                  AI & kho đề để chọn hoặc tạo đề mới.
                </p>
              )}

            <span className="field-label">
              Trình độ của bạn <span>· Theo khung CEFR</span>
            </span>
            <div className="level-grid" role="group" aria-label="Trình độ">
              {levels.map((level, i) => (
                <button
                  key={level}
                  className={`level ${settings.level === level ? "selected" : ""}`}
                  aria-pressed={settings.level === level}
                  onClick={() => updateSettings({ level })}
                >
                  <b>{level}</b>
                  <small>{levelNames[i]}</small>
                </button>
              ))}
            </div>
            <p className="level-description">{descriptions[settings.level]}</p>
            <span className="field-label">Ai ra đề cho bạn?</span>
            <div className="mode-choices" role="group" aria-label="Nguồn ra đề">
              {[
                ["sample", "▤ Bộ bài mẫu"],
                ["ai", "✧ AI & kho đề"],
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
                  Chủ đề luyện tập
                </label>
                <div className="select-wrap">
                  <select
                    id="topic"
                    disabled={settings.mode === "sample"}
                    value={settings.topic}
                    onChange={(e) => updateSettings({ topic: e.target.value })}
                  >
                    {topics.map((topic) => (
                      <option key={topic}>{topic}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="count">
                  Số câu hỏi
                </label>
                <div className="select-wrap">
                  <select
                    id="count"
                    value={settings.count}
                    onChange={(e) =>
                      updateSettings({ count: Number(e.target.value) })
                    }
                  >
                    {[30, 40, 50].map((count) => (
                      <option key={count} value={count}>
                        {count} câu
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="hint-setting">
              <div>
                <strong>Cho phép gợi ý</strong>
                <p>Bấm xem gợi ý khi cần, không hiện ngay đáp án.</p>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  aria-label="Cho phép gợi ý"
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
                ? "Bài mẫu được chấm theo đáp án cố định. Chọn AI & kho đề để tái sử dụng đề đã lưu."
                : connected
                  ? "Đã kết nối MongoDB · Luyện đề đã lưu không gọi AI ra đề."
                  : "Kết nối MongoDB để lưu và tái sử dụng đề AI."}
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
                ? "Đang chuẩn bị đề…"
                : settings.mode === "ai"
                  ? "Luyện đề đã lưu"
                  : "Bắt đầu luyện tập"}
            </button>
            <button
              className="secondary full spaced"
              disabled={busy}
              onClick={() => start({ random: true })}
            >
              Đề ngẫu nhiên · Không gọi AI ra đề
            </button>
            {settings.mode === "ai" && canCreate && (
              <button
                className="secondary full spaced"
                disabled={busy || !status?.ai}
                onClick={() => start({ fresh: true })}
              >
                Tạo đề mới bằng AI
              </button>
            )}
            <p className="button-note">
              {canCreate
                ? "Chỉ nút tạo mới dùng AI ra đề và tự lưu đề vào MongoDB."
                : "Chọn đề có sẵn hoặc đề ngẫu nhiên từ kho chung. Người ra đề sẽ bổ sung đề mới."}
            </p>
          </div>
        </section>
        <aside className="practice-aside">
          <div className="coach-card">
            <div className="coach-monogram" aria-hidden="true">
              Я
            </div>
            <span className="eyebrow">NGƯỜI BẠN ĐỒNG HÀNH</span>
            <h2>
              Hiểu vì sao.
              <br />
              Nhớ lâu hơn.
            </h2>
            <p>Mỗi lỗi sai là một cơ hội để hiểu tiếng Nga rõ hơn một chút.</p>
            {[
              "Giải thích bằng tiếng Việt",
              "Gợi ý khi bạn cần",
              "Xem lại từng câu sau khi nộp",
            ].map((text) => (
              <div className="coach-check" key={text}>
                <span>✓</span>
                {text}
              </div>
            ))}
          </div>
          <div className="tip-card">
            <h3>✦ Một mẹo nhỏ</h3>
            <p>
              Hãy thử tự trả lời trước khi mở gợi ý. Đọc lý do và thử đặt một
              câu tương tự.
            </p>
            <a
              className="source-link"
              href="https://drive.google.com/drive/folders/14B7ez_Rn__QElreVctadtciuX-TMibMI"
              target="_blank"
              rel="noopener noreferrer"
            >
              ▤ Thư mục tài liệu của bạn
            </a>
            <p className="notice">
              Đây là công cụ luyện tập, không phải bài thi chứng nhận CEFR.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
