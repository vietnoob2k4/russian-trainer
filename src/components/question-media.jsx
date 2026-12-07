"use client";

import { useRef, useState } from "react";
export function QuestionMedia({ question }) {
  const audio = useRef(null);
  const [error, setError] = useState(false);
  return (
    <>
      {question.imageId && (
        <figure className="exercise-figure">
          <img
            src={"/api/assets/" + question.imageId}
            alt="Tranh minh họa cho câu hỏi; hãy quan sát vật trong tranh."
            width="360"
            height="280"
          />
          <figcaption>
            Quan sát tranh và ngữ cảnh để điền từ tiếng Nga.
          </figcaption>
        </figure>
      )}
      {question.audioId && (
        <section className="listening-panel" aria-label="Bản nghe tiếng Nga">
          <strong>♬ Bản nghe tiếng Nga</strong>
          <audio
            ref={audio}
            controls
            preload="none"
            src={"/api/assets/" + question.audioId}
            onError={() => setError(true)}
          />
          <div className="audio-rates">
            {[0.75, 1, 1.25].map((rate) => (
              <button
                key={rate}
                type="button"
                className="secondary"
                onClick={() => {
                  if (audio.current) audio.current.playbackRate = rate;
                }}
              >
                {rate === 0.75 ? "Chậm" : rate === 1 ? "Bình thường" : "Nhanh"}{" "}
                · {rate}×
              </button>
            ))}
          </div>
          <p className="tiny">
            Giọng đọc tổng hợp. Nghe lại không gọi AI. Bản chép lời chỉ xuất
            hiện trong giải thích sau khi chấm.
          </p>
          {error && (
            <p className="error" role="alert">
              Không tải được bản nghe. Kiểm tra kết nối MongoDB rồi mở lại bài.
            </p>
          )}
        </section>
      )}
    </>
  );
}
