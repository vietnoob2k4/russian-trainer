"use client";

import { useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

export function QuestionMedia({ question }) {
  const { lang } = useTrainer();
  const audio = useRef(null);
  const [error, setError] = useState(false);
  return (
    <>
      {question.imageId && (
        <figure className="exercise-figure">
          <img
            src={"/api/assets/" + question.imageId}
            alt={pick(
              lang,
              "Tranh minh họa cho câu hỏi; hãy quan sát vật trong tranh.",
              "Иллюстрация к заданию; рассмотрите изображённый предмет.",
            )}
            width="360"
            height="280"
          />
          <figcaption>
            {pick(
              lang,
              "Quan sát tranh và ngữ cảnh để điền từ tiếng Nga.",
              "Посмотрите на картинку и контекст, чтобы вписать русское слово.",
            )}
          </figcaption>
        </figure>
      )}
      {question.audioId && (
        <section
          className="listening-panel"
          aria-label={pick(lang, "Bản nghe tiếng Nga", "Аудиозапись задания")}
        >
          <strong>
            {pick(lang, "♬ Bản nghe tiếng Nga", "♬ Аудио на русском")}
          </strong>
          <audio
            ref={audio}
            controls
            preload="none"
            src={"/api/assets/" + question.audioId}
            onLoadStart={() => setError(false)}
            onCanPlay={() => setError(false)}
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
                {rate === 0.75
                  ? pick(lang, "Chậm", "Медленно")
                  : rate === 1
                    ? pick(lang, "Bình thường", "Обычно")
                    : pick(lang, "Nhanh", "Быстро")}{" "}
                · {rate}×
              </button>
            ))}
          </div>
          <p className="tiny">
            {pick(
              lang,
              "Giọng đọc tổng hợp. Nghe lại không gọi AI. Bản chép lời chỉ xuất hiện trong giải thích sau khi chấm.",
              "Синтезированный голос. Повторное прослушивание не обращается к ИИ. Расшифровка откроется после проверки.",
            )}
          </p>
          {error && (
            <p className="error" role="alert">
              {pick(
                lang,
                "Không tải được bản nghe. Kiểm tra kết nối MongoDB rồi mở lại bài.",
                "Не удалось загрузить аудио. Проверьте подключение к MongoDB и откройте тест снова.",
              )}
            </p>
          )}
        </section>
      )}
    </>
  );
}
