"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

const encode = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
export function SpeechRecorder({ index }) {
  const {
    exam,
    connected,
    busy,
    status,
    speechDrafts,
    updateSpeechDraft,
    recordingActive,
    setRecordingActive,
    api,
    run,
    changeAnswer,
    lang,
  } = useTrainer();
  const draft = speechDrafts[index];
  const recorder = useRef(null),
    stream = useRef(null),
    timer = useRef(null),
    mounted = useRef(true);
  const [seconds, setSeconds] = useState(0),
    [error, setError] = useState(""),
    [requesting, setRequesting] = useState(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearInterval(timer.current);
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((track) => track.stop());
      setRecordingActive(false);
    };
  }, [setRecordingActive]);
  async function save(payload) {
    await run(async () => {
      await api("/api/speech/recording", {
        token: exam.token,
        questionId: index,
        audio: payload.audio,
        mime: payload.mime,
      });
      updateSpeechDraft(index, { saved: true });
    });
  }
  async function record() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError(
        pick(
          lang,
          "Trình duyệt chưa hỗ trợ ghi âm. Bạn có thể luyện nói bằng thiết bị khác và nhập bản chép lời bên dưới.",
          "Браузер не поддерживает запись. Произнесите ответ на другом устройстве и введите текст ниже.",
        ),
      );
      return;
    }
    setError("");
    setRequesting(true);
    try {
      const capture = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      if (!mounted.current) {
        capture.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = capture;
      const mime = ["audio/webm", "audio/ogg", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const next = new MediaRecorder(
          capture,
          mime ? { mimeType: mime } : undefined,
        ),
        chunks = [];
      recorder.current = next;
      next.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      next.onstop = async () => {
        clearInterval(timer.current);
        capture.getTracks().forEach((t) => t.stop());
        setRecordingActive(false);
        if (!mounted.current) return;
        const blob = new Blob(chunks, { type: next.mimeType });
        if (blob.size > 900000 || blob.size < 64) {
          setError(
            pick(
              lang,
              "Bản ghi không hợp lệ hoặc vượt 900 KB. Hãy ghi lại ngắn hơn.",
              "Некорректная запись или размер больше 900 КБ. Попробуйте короче.",
            ),
          );
          return;
        }
        const audio = await encode(blob),
          url = URL.createObjectURL(blob);
        if (draft?.url) URL.revokeObjectURL(draft.url);
        const value = {
          audio,
          url,
          mime: (next.mimeType || mime || "audio/webm").split(";")[0],
          saved: false,
        };
        updateSpeechDraft(index, value);
        if (connected) await save(value);
      };
      next.start();
      setSeconds(0);
      setRecordingActive(true);
      const started = Date.now();
      timer.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 60 && next.state === "recording") next.stop();
      }, 500);
    } catch {
      setError(
        pick(
          lang,
          "Chưa được cấp quyền micro hoặc không mở được thiết bị. Bạn vẫn có thể nhập bản chép lời bên dưới.",
          "Нет доступа к микрофону или не удалось открыть устройство. Можно ввести ответ текстом ниже.",
        ),
      );
    } finally {
      if (mounted.current) setRequesting(false);
    }
  }
  async function transcribe() {
    await run(async () => {
      const data = await api("/api/speech/transcribe", {
        token: exam.token,
        questionId: index,
        audio: draft.audio,
        mime: draft.mime,
      });
      updateSpeechDraft(index, { saved: true });
      changeAnswer(index, data.text);
    });
  }
  return (
    <section
      className="speaking-panel"
      aria-label={pick(lang, "Luyện nói và ghi âm", "Устная речь и запись")}
    >
      <strong>
        {pick(lang, "◎ Luyện nói thành tiếng", "◎ Устная практика")}
      </strong>
      <p>
        {pick(
          lang,
          "Ghi tối đa 60 giây mỗi lượt. Khi kết nối DB, bản ghi tự lưu để nghe lại trong lịch sử.",
          "До 60 секунд на попытку. При подключённой БД запись сохраняется для истории.",
        )}
      </p>
      <div className="result-actions">
        {recordingActive ? (
          <button className="primary" onClick={() => recorder.current?.stop()}>
            {pick(lang, "Dừng ghi", "Стоп")} · {seconds}s
          </button>
        ) : (
          <button
            className="primary"
            disabled={busy || requesting}
            onClick={record}
          >
            {requesting
              ? pick(lang, "Đang mở micro…", "Открываем микрофон…")
              : draft
                ? pick(lang, "Ghi lại", "Записать заново")
                : pick(lang, "Bắt đầu ghi âm", "Начать запись")}
          </button>
        )}
        {draft && connected && !draft.saved && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() => save(draft)}
          >
            {pick(lang, "Lưu bản ghi vào DB", "Сохранить в БД")}
          </button>
        )}
      </div>
      {draft && (
        <>
          <audio controls src={draft.url} />
          <p className="tiny">
            {draft.saved
              ? pick(
                  lang,
                  "✓ Bản ghi đã lưu trong MongoDB.",
                  "✓ Запись сохранена в MongoDB.",
                )
              : pick(
                  lang,
                  "Bản ghi đang ở thiết bị này; hãy lưu trước khi tải lại trang.",
                  "Запись хранится локально; сохраните её до обновления страницы.",
                )}
          </p>
          {connected && (
            <button
              className="secondary"
              disabled={busy || recordingActive || !status?.ai}
              onClick={transcribe}
            >
              {pick(lang, "Chép lời bằng AI", "Распознать речь с ИИ")}
            </button>
          )}
        </>
      )}
      <p className="tiny">
        {pick(
          lang,
          "Chỉ nút “Chép lời bằng AI” gửi âm thanh đến OpenAI. Có thể tự nhập hoặc sửa bản chép lời để trả lời câu hỏi. Chấm từ bản chép lời đánh giá nội dung và ngôn ngữ, không đo phát âm.",
          "Только кнопка «Распознать речь с ИИ» отправляет аудио в OpenAI. Текст можно ввести или поправить вручную. Оценка по тексту проверяет смысл и язык, а не произношение.",
        )}
      </p>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}
