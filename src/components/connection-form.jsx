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
        Lưu đề một lần, luyện nhiều lần. Chỉ tạo đề bằng AI khi bạn nhấn nút tạo
        đề mới.
      </p>
      <section className="panel db-panel">
        <div className="form-content">
          <p className="tiny">
            Cluster: {status.cluster}
            <br />
            Database: {status.database}
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              const password = String(data.get("password"));
              form.elements.password.value = "";
              void connect(String(data.get("username")), password);
            }}
          >
            <fieldset disabled={busy}>
              <label className="field-label" htmlFor="db-username">
                Username MongoDB
              </label>
              <input
                className="db-input"
                id="db-username"
                name="username"
                autoComplete="username"
                maxLength={256}
                required
              />
              <label className="field-label" htmlFor="db-password">
                Password MongoDB
              </label>
              <input
                className="db-input"
                id="db-password"
                name="password"
                type="password"
                autoComplete="off"
                maxLength={1024}
                required
              />
              <p className="tiny">
                Dùng tài khoản Database Access có quyền readWrite trên
                russian_trainer. Mật khẩu chỉ gửi đến backend của app, không lưu
                trong trình duyệt.
              </p>
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              <button className="primary full" type="submit">
                {busy ? "Đang kết nối…" : "Kết nối và bắt đầu"}
              </button>
            </fieldset>
          </form>
          <button
            className="secondary full"
            disabled={busy}
            onClick={skipDatabase}
          >
            Luyện bài mẫu không cần DB
          </button>
        </div>
      </section>
    </>
  );
}
