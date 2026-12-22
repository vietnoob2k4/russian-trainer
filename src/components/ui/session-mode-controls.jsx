"use client";

import { useTrainer } from "@/providers/trainer-provider";
export function SessionModeControls() {
  const { settings, updateSettings, busy } = useTrainer();
  return (
    <>
      <span className="field-label">Chế độ làm bài</span>
      <div className="mode-choices" role="group" aria-label="Chế độ làm bài">
        {[
          ["practice", "Luyện tập", "Hiện kết quả ngay từng câu"],
          ["exam", "Thi", "Làm đủ câu rồi nộp để chấm"],
        ].map(([value, label, description]) => (
          <button
            key={value}
            className={`mode ${settings.sessionMode === value ? "selected" : ""}`}
            aria-pressed={settings.sessionMode === value}
            disabled={busy}
            onClick={() => updateSettings({ sessionMode: value })}
          >
            {label}
            <small>{description}</small>
          </button>
        ))}
      </div>
    </>
  );
}
