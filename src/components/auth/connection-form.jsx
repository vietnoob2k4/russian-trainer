"use client";

import { useTrainer } from "@/providers/trainer-provider";

export function ConnectionForm() {
  const { connect, skipDatabase, busy, error, status } = useTrainer();
  return (
    <section className="auth-card auth-card-compact">
      <div className="eyebrow">KHO ĐỀ TIẾNG NGA CỦA BẠN</div>
      <h1>
        Kết nối <em>MongoDB.</em>
      </h1>
      <p className="auth-lead">
        Ứng dụng tự kết nối bằng cấu hình dự án. Bạn không cần nhập tài khoản cơ
        sở dữ liệu trên giao diện.
      </p>
      <div className="form-content">
        <p className="auth-db-status">Hiện chưa kết nối được kho đề.</p>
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
          {busy ? "Đang kết nối…" : "Thử kết nối lại"}
        </button>
        {!status?.authRequired && (
          <button
            className="secondary full spaced"
            disabled={busy}
            onClick={skipDatabase}
          >
            Luyện bài mẫu không cần DB
          </button>
        )}
      </div>
    </section>
  );
}
