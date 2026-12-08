"use client";

import { useTrainer } from "./trainer-provider";
export function ConnectionForm() {
  const { connect, skipDatabase, busy, error, status } = useTrainer();
  return (
    <>
      <div className="eyebrow">KHO ĐỀ TIẾNG NGA CỦA BẠN</div>
      <h1>
        Kết nối <em>MongoDB.</em>
      </h1>
      <p className="lead">
        Ứng dụng tự kết nối bằng cấu hình dự án. Bạn không cần nhập tài khoản
        trên giao diện.
      </p>
      <section className="panel db-panel">
        <div className="form-content">
          <p>Hiện chưa kết nối được kho đề.</p>
          {(error || status.dbError) && (
            <div className="error" role="alert">
              {error || status.dbError}
            </div>
          )}
          <button className="primary full" disabled={busy} onClick={connect}>
            {busy ? "Đang kết nối…" : "Thử kết nối lại"}
          </button>
          {!status.authRequired && (
            <button
              className="secondary full"
              disabled={busy}
              onClick={skipDatabase}
            >
              Luyện bài mẫu không cần DB
            </button>
          )}
        </div>
      </section>
    </>
  );
}
