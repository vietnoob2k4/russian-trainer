"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { exerciseTypes } from "@/lib/shared/exercise-types";
import { formatDate } from "@/lib/client/constants";
import { ExamRow, QuestionContent, roleOptions, UserRow } from "./admin-rows";
import { DetailDialog } from "./detail-dialog";

const sections = {
  overview: "Tổng quan",
  users: "Tài khoản",
  exams: "Đề thi",
  questions: "Câu hỏi",
  attempts: "Bài làm",
  settings: "Hệ thống",
};

export function AdminScreen() {
  const { user, api, run, busy, error, navigate } = useTrainer();
  const [section, setSection] = useState("overview");
  const [data, setData] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({});
  const [search, setSearch] = useState("");
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState(null);
  const [newUser, setNewUser] = useState({
    username: "",
    password: "",
    role: "student",
  });
  useEffect(() => {
    if (!user?.isAdmin) return;
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    setData(null);
    api(`/api/admin/${section}`, { ...filters, offset: page * 20 })
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, user?.id, user?.isAdmin, section, filters, page, revision]);
  useEffect(() => {
    if (!user?.isAdmin || section !== "attempts") return;
    let cancelled = false;
    api("/api/admin/users", {})
      .then((next) => {
        if (!cancelled) setUsers(next.users);
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [api, user?.id, user?.isAdmin, section, revision]);
  const refresh = () => setRevision((v) => v + 1);
  async function mutate(target, body, success) {
    setMessage("");
    return run(async () => {
      const response = await api(`/api/admin/${target}`, body);
      setMessage(typeof success === "function" ? success(response) : success);
      refresh();
      return true;
    });
  }
  function inspect(target, id) {
    return run(async () =>
      setDetail(await api(`/api/admin/${target}`, { action: "detail", id })),
    );
  }
  function switchSection(next) {
    setData(null);
    setLoading(true);
    setSection(next);
    setFilters({});
    setSearch("");
    setPage(0);
    setMessage("");
    setDetail(null);
  }
  function filter(patch) {
    setFilters((old) => ({ ...old, ...patch }));
    setPage(0);
  }
  if (!user?.isAdmin)
    return (
      <section className="panel empty">
        <h1>Trang quản trị</h1>
        <p>Tài khoản của bạn không có quyền quản trị.</p>
        <button className="primary" onClick={() => navigate("/portal")}>
          Về trang luyện tập
        </button>
      </section>
    );
  const disabled = busy || loading;
  return (
    <>
      <div className="eyebrow">QUẢN TRỊ RUSSO</div>
      <div className="admin-title">
        <div>
          <h1>
            Quản lý <em>không gian học.</em>
          </h1>
          <p className="lead">
            Tài khoản, nội dung và kết quả học tập trong một nơi.
          </p>
        </div>
        <button className="secondary" disabled={disabled} onClick={refresh}>
          Làm mới
        </button>
      </div>
      <nav className="admin-tabs" aria-label="Mục quản trị">
        {Object.entries(sections).map(([key, label]) => (
          <button
            className={section === key ? "primary" : "secondary"}
            aria-pressed={section === key}
            key={key}
            onClick={() => switchSection(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {message && (
        <p className="status-note" role="status">
          {message}
        </p>
      )}
      {(error || loadError) && (
        <div className="error" role="alert">
          {error || loadError}
        </div>
      )}
      {["exams", "questions"].includes(section) && (
        <form
          className="admin-filters"
          onSubmit={(e) => {
            e.preventDefault();
            filter({ search });
          }}
        >
          <label className="admin-grow">
            Tìm nội dung
            <input
              aria-label="Từ khóa tìm kiếm"
              value={search}
              maxLength={120}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                section === "exams"
                  ? "Tên đề hoặc chủ đề…"
                  : "Nội dung câu hỏi…"
              }
            />
          </label>
          {section === "exams" ? (
            <>
              <label>
                Trạng thái
                <select
                  value={filters.state || "all"}
                  onChange={(e) => filter({ state: e.target.value })}
                >
                  <option value="all">Tất cả</option>
                  <option value="active">Đang hiển thị</option>
                  <option value="archived">Đã ẩn</option>
                </select>
              </label>
              <label>
                Trình độ
                <select
                  value={filters.level || ""}
                  onChange={(e) => filter({ level: e.target.value })}
                >
                  <option value="">Tất cả</option>
                  {["A1", "A2", "B1", "B2", "C1", "C2"].map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <label>
              Dạng bài
              <select
                value={filters.type || ""}
                onChange={(e) => filter({ type: e.target.value })}
              >
                <option value="">Tất cả</option>
                {Object.entries(exerciseTypes).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button className="primary" disabled={disabled}>
            Tìm kiếm
          </button>
        </form>
      )}
      {section === "attempts" && (
        <label className="admin-user-filter">
          Lọc theo tài khoản
          <select
            value={filters.userId || ""}
            onChange={(e) => filter({ userId: e.target.value })}
          >
            <option value="">Tất cả tài khoản</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.username}
              </option>
            ))}
          </select>
        </label>
      )}
      {loading ? (
        <p role="status">Đang tải dữ liệu quản trị…</p>
      ) : (
        data && (
          <>
            {section === "overview" && (
              <>
                <div className="admin-stats">
                  {[
                    ["Tài khoản", data.userCount, "users"],
                    ["Đề đang hiển thị", data.examCount, "exams"],
                    ["Đề đã ẩn", data.archivedCount, "exams"],
                    ["Câu hỏi dùng chung", data.questionCount, "questions"],
                    ["Bài đã nộp", data.attemptCount, "attempts"],
                    [
                      "Kết quả chấm được tái sử dụng",
                      data.gradeCount,
                      "settings",
                    ],
                  ].map(([label, value, target]) => (
                    <button
                      className="panel admin-stat"
                      key={label}
                      onClick={() => switchSection(target)}
                    >
                      <strong>{value}</strong>
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                <section className="panel admin-item">
                  <h2>Thao tác nhanh</h2>
                  <p>
                    Tạo đề bằng AI khi cần nội dung mới. Các đề đã lưu tiếp tục
                    dùng chung cho mọi người học.
                  </p>
                  <div className="admin-actions">
                    <button
                      className="primary"
                      onClick={() => navigate("/portal")}
                    >
                      Ra đề mới
                    </button>
                    <button
                      className="secondary"
                      onClick={() => navigate("/library")}
                    >
                      Mở kho đề & thêm bộ mẫu
                    </button>
                  </div>
                </section>
              </>
            )}
            {section === "users" && (
              <>
                {!!data.resetRequests?.length && (
                  <section className="panel admin-item">
                    <h2>
                      Yêu cầu đặt lại mật khẩu ({data.resetRequests.length})
                    </h2>
                    {data.resetRequests.map((req) => (
                      <article className="admin-reset-row" key={req.id}>
                        <div>
                          <strong>{req.username}</strong>
                          <p className="tiny">
                            {formatDate(req.requestedAt)}
                            {req.note ? ` · ${req.note}` : ""}
                          </p>
                        </div>
                        <div className="admin-actions">
                          <button
                            className="primary"
                            disabled={busy}
                            onClick={() =>
                              mutate(
                                "users",
                                { action: "recovery", id: req.userId },
                                (res) =>
                                  `Đã cấp mã khôi phục 1 lần cho ${res.username}: ${res.recoveryCode}`,
                              )
                            }
                          >
                            Cấp mã khôi phục
                          </button>
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() =>
                              mutate(
                                "users",
                                { action: "dismiss-reset", id: req.userId },
                                "Đã bỏ qua yêu cầu đặt lại mật khẩu.",
                              )
                            }
                          >
                            Bỏ qua
                          </button>
                        </div>
                      </article>
                    ))}
                  </section>
                )}
                <section className="panel admin-item">
                  <h2>Thêm tài khoản</h2>
                  <form
                    className="admin-actions"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (
                        await mutate(
                          "users",
                          { action: "create", ...newUser },
                          "Đã tạo tài khoản.",
                        )
                      )
                        setNewUser({
                          username: "",
                          password: "",
                          role: "student",
                        });
                    }}
                  >
                    <label>
                      Tên đăng nhập
                      <input
                        required
                        minLength={3}
                        maxLength={40}
                        pattern="[A-Za-z0-9_.\-]{3,40}"
                        autoComplete="off"
                        value={newUser.username}
                        onChange={(e) =>
                          setNewUser({ ...newUser, username: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Mật khẩu
                      <input
                        type="password"
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete="new-password"
                        value={newUser.password}
                        onChange={(e) =>
                          setNewUser({ ...newUser, password: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Vai trò
                      <select
                        value={newUser.role}
                        onChange={(e) =>
                          setNewUser({ ...newUser, role: e.target.value })
                        }
                      >
                        {roleOptions}
                      </select>
                    </label>
                    <button className="primary" disabled={busy}>
                      Tạo tài khoản
                    </button>
                  </form>
                  <p className="tiny">
                    Khóa, đổi quyền hoặc đặt lại mật khẩu sẽ thu hồi các phiên
                    đăng nhập cũ. Không thể tự khóa hoặc bỏ quyền quản trị của
                    mình.
                  </p>
                </section>
                <p>{data.users.length} tài khoản</p>
                <div className="panel">
                  {data.users.map((u) => (
                    <UserRow
                      key={`${u.id}-${u.role}-${u.isAdmin}-${u.disabled}`}
                      user={u}
                      actor={user}
                      mutate={mutate}
                      busy={busy}
                    />
                  ))}
                </div>
              </>
            )}
            {section === "exams" && (
              <>
                <p>
                  {data.total} đề · Ẩn đề khỏi kho luyện và khôi phục bất cứ lúc
                  nào. Bài làm đã nộp được giữ nguyên.
                </p>
                <div className="panel">
                  {data.rows.map((exam) => (
                    <ExamRow
                      key={`${exam.id}-${exam.title}-${exam.archived}`}
                      exam={exam}
                      mutate={mutate}
                      inspect={inspect}
                      busy={busy}
                    />
                  ))}
                </div>
              </>
            )}
            {section === "questions" && (
              <>
                <p>
                  {data.total} câu hỏi · Xem nội dung và đáp án của ngân hàng
                  câu hỏi dùng chung.
                </p>
                <div className="panel admin-item">
                  {data.rows.map((q) => (
                    <QuestionContent key={q.id} question={q} />
                  ))}
                </div>
              </>
            )}
            {section === "attempts" && (
              <>
                <p>
                  {data.total} bài đã nộp · Quản trị viên có thể xem kết quả của
                  mọi tài khoản.
                </p>
                <div className="panel">
                  {data.rows.map((row) => (
                    <article className="admin-item admin-attempt" key={row.id}>
                      <div>
                        <h3>
                          {row.username} · {row.title}
                        </h3>
                        <p className="tiny">
                          {row.level} · {row.count} câu ·{" "}
                          {row.sessionMode === "exam" ? "Thi" : "Luyện tập"} ·{" "}
                          {formatDate(row.date)}
                        </p>
                        <strong>{row.score ?? "Chờ đánh giá"}/100</strong>
                      </div>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => inspect("attempts", row.id)}
                      >
                        Xem bài làm
                      </button>
                    </article>
                  ))}
                </div>
              </>
            )}
            {section === "settings" && (
              <section className="panel admin-item">
                <h2>Trạng thái hệ thống</h2>
                <dl className="admin-system">
                  <dt>MongoDB</dt>
                  <dd>{data.dbConnected ? "Đã kết nối" : "Chưa kết nối"}</dd>
                  <dt>OpenAI API</dt>
                  <dd>
                    {data.aiConfigured
                      ? "Đã cấu hình khóa · Chưa kiểm tra credit"
                      : "Chưa cấu hình"}
                  </dd>
                  <dt>Model ra đề</dt>
                  <dd>{data.model}</dd>
                  <dt>Phiên đăng nhập</dt>
                  <dd>{data.sessionHours} giờ</dd>
                </dl>
                <p className="tiny">
                  Kết nối DB được cấu hình trong appsettings.local.json. AI được
                  cấu hình trong .env.local. Thay đổi các file này rồi khởi động
                  lại ứng dụng để áp dụng.
                </p>
              </section>
            )}
            {["exams", "questions", "attempts"].includes(section) && (
              <>
                {!data.rows.length && (
                  <p className="panel empty">Chưa có dữ liệu phù hợp.</p>
                )}
                <Pagination
                  page={page}
                  hasMore={data.hasMore}
                  disabled={disabled}
                  onChange={setPage}
                />
              </>
            )}
          </>
        )
      )}
      {detail && <DetailDialog detail={detail} close={() => setDetail(null)} />}
    </>
  );
}
