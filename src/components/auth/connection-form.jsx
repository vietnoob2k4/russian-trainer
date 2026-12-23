"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

export function ConnectionForm() {
  const { connect, skipDatabase, busy, error, status, lang } = useTrainer();
  return (
    <section className="auth-card auth-card-compact">
      <div className="eyebrow">
        {pick(lang, "KHO ĐỀ TIẾNG NGA CỦA BẠN", "ВАША БАЗА ЗАДАНИЙ")}
      </div>
      <h1>
        {pick(lang, "Kết nối ", "Подключение ")}
        <em>MongoDB.</em>
      </h1>
      <p className="auth-lead">
        {pick(
          lang,
          "Ứng dụng tự kết nối bằng cấu hình dự án. Bạn không cần nhập tài khoản cơ sở dữ liệu trên giao diện.",
          "Приложение подключается автоматически по настройкам проекта. Вводить данные базы вручную не нужно.",
        )}
      </p>
      <div className="form-content">
        <p className="auth-db-status">
          {pick(
            lang,
            "Hiện chưa kết nối được kho đề.",
            "База заданий пока не подключена.",
          )}
        </p>
        {(error || status?.dbError) && (
          <div className="error" role="alert">
            {error || status.dbError}
          </div>
        )}
        <button
          className="primary full spaced"
          disabled={busy}
          onClick={connect}
        >
          {busy
            ? pick(lang, "Đang kết nối…", "Подключение…")
            : pick(lang, "Thử kết nối lại", "Повторить подключение")}
        </button>
        {!status?.authRequired && (
          <button
            className="secondary full spaced"
            disabled={busy}
            onClick={skipDatabase}
          >
            {pick(
              lang,
              "Luyện bài mẫu không cần DB",
              "Тренироваться без базы данных",
            )}
          </button>
        )}
      </div>
    </section>
  );
}
