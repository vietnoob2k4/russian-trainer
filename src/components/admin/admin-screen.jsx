"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { exerciseTypes } from "@/lib/shared/exercise-types";
import { formatDate } from "@/lib/client/constants";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";
import {
  ExamRow,
  getRoleOptions,
  QuestionContent,
  UserRow,
} from "./admin-rows";
import { DetailDialog } from "./detail-dialog";

const sections = [
  ["overview", "Tổng quan", "Обзор"],
  ["users", "Tài khoản", "Аккаунты"],
  ["exams", "Đề thi", "Тесты"],
  ["questions", "Câu hỏi", "Вопросы"],
  ["attempts", "Bài làm", "Попытки"],
  ["settings", "Hệ thống", "Система"],
];

export function AdminScreen() {
  const { user, api, run, busy, error, navigate, lang } = useTrainer();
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
        <h1>{pick(lang, "Trang quản trị", "Панель администратора")}</h1>
        <p>
          {pick(
            lang,
            "Tài khoản của bạn không có quyền quản trị.",
            "У вашего аккаунта нет прав администратора.",
          )}
        </p>
        <button className="primary" onClick={() => navigate("/portal")}>
          {pick(lang, "Về trang luyện tập", "К тренировке")}
        </button>
      </section>
    );
  const disabled = busy || loading;
  return (
    <>
      <div className="eyebrow">
        {pick(lang, "QUẢN TRỊ RUSSO", "УПРАВЛЕНИЕ RUSSO")}
      </div>
      <div className="admin-title">
        <div>
          <h1>
            {pick(lang, "Quản lý ", "Управление ")}
            <em>{pick(lang, "không gian học.", "порталом.")}</em>
          </h1>
          <p className="lead">
            {pick(
              lang,
              "Tài khoản, nội dung và kết quả học tập trong một nơi.",
              "Аккаунты, материалы и результаты учеников в одном разделе.",
            )}
          </p>
        </div>
        <button className="secondary" disabled={disabled} onClick={refresh}>
          {pick(lang, "Làm mới", "Обновить")}
        </button>
      </div>
      <nav
        className="admin-tabs"
        aria-label={pick(lang, "Mục quản trị", "Разделы управления")}
      >
        {sections.map(([key, viLabel, ruLabel]) => (
          <button
            className={section === key ? "primary" : "secondary"}
            aria-pressed={section === key}
            key={key}
            onClick={() => switchSection(key)}
          >
            {pick(lang, viLabel, ruLabel)}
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
            {pick(lang, "Tìm nội dung", "Поиск")}
            <input
              aria-label={pick(lang, "Từ khóa tìm kiếm", "Ключевое слово")}
              value={search}
              maxLength={120}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                section === "exams"
                  ? pick(lang, "Tên đề hoặc chủ đề…", "Название или тема…")
                  : pick(lang, "Nội dung câu hỏi…", "Текст вопроса…")
              }
            />
          </label>
          {section === "exams" ? (
            <>
              <label>
                {pick(lang, "Trạng thái", "Статус")}
                <select
                  value={filters.state || "all"}
                  onChange={(e) => filter({ state: e.target.value })}
                >
                  <option value="all">{pick(lang, "Tất cả", "Все")}</option>
                  <option value="active">
                    {pick(lang, "Đang hiển thị", "Активные")}
                  </option>
                  <option value="archived">
                    {pick(lang, "Đã ẩn", "Скрытые")}
                  </option>
                </select>
              </label>
              <label>
                {pick(lang, "Trình độ", "Уровень")}
                <select
                  value={filters.level || ""}
                  onChange={(e) => filter({ level: e.target.value })}
                >
                  <option value="">{pick(lang, "Tất cả", "Все")}</option>
                  {["A1", "A2", "B1", "B2", "C1", "C2"].map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <label>
              {pick(lang, "Dạng bài", "Тип задания")}
              <select
                value={filters.type || ""}
                onChange={(e) => filter({ type: e.target.value })}
              >
                <option value="">{pick(lang, "Tất cả", "Все")}</option>
                {Object.keys(exerciseTypes).map((key) => (
                  <option key={key} value={key}>
                    {exerciseTypeLabel(key, lang)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button className="primary" disabled={disabled}>
            {pick(lang, "Tìm kiếm", "Найти")}
          </button>
        </form>
      )}
      {section === "attempts" && (
        <label className="admin-user-filter">
          {pick(lang, "Lọc theo tài khoản", "Фильтр по аккаунту")}
          <select
            value={filters.userId || ""}
            onChange={(e) => filter({ userId: e.target.value })}
          >
            <option value="">
              {pick(lang, "Tất cả tài khoản", "Все аккаунты")}
            </option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.username}
              </option>
            ))}
          </select>
        </label>
      )}
      {loading ? (
        <p role="status">
          {pick(
            lang,
            "Đang tải dữ liệu quản trị…",
            "Загружаем данные управления…",
          )}
        </p>
      ) : (
        data && (
          <>
            {section === "overview" && (
              <>
                <div className="admin-stats">
                  {[
                    [
                      pick(lang, "Tài khoản", "Аккаунты"),
                      data.userCount,
                      "users",
                    ],
                    [
                      pick(lang, "Đề đang hiển thị", "Активные тесты"),
                      data.examCount,
                      "exams",
                    ],
                    [
                      pick(lang, "Đề đã ẩn", "Скрытые тесты"),
                      data.archivedCount,
                      "exams",
                    ],
                    [
                      pick(lang, "Câu hỏi dùng chung", "Вопросы в банке"),
                      data.questionCount,
                      "questions",
                    ],
                    [
                      pick(lang, "Bài đã nộp", "Сданные попытки"),
                      data.attemptCount,
                      "attempts",
                    ],
                    [
                      pick(
                        lang,
                        "Kết quả chấm được tái sử dụng",
                        "Сохранённые проверки",
                      ),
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
                  <h2>{pick(lang, "Thao tác nhanh", "Быстрые действия")}</h2>
                  <p>
                    {pick(
                      lang,
                      "Tạo đề bằng AI khi cần nội dung mới. Các đề đã lưu tiếp tục dùng chung cho mọi người học.",
                      "Создавайте тесты через ИИ, когда нужны новые задания. Сохранённые варианты доступны всем ученикам.",
                    )}
                  </p>
                  <div className="admin-actions">
                    <button
                      className="primary"
                      onClick={() => navigate("/portal")}
                    >
                      {pick(lang, "Ra đề mới", "Создать тест")}
                    </button>
                    <button
                      className="secondary"
                      onClick={() => navigate("/library")}
                    >
                      {pick(
                        lang,
                        "Mở kho đề & thêm bộ mẫu",
                        "Открыть банк тестов",
                      )}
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
                      {pick(
                        lang,
                        `Yêu cầu đặt lại mật khẩu (${data.resetRequests.length})`,
                        `Заявки на сброс пароля (${data.resetRequests.length})`,
                      )}
                    </h2>
                    {data.resetRequests.map((req) => (
                      <article className="admin-reset-row" key={req.id}>
                        <div>
                          <strong>{req.username}</strong>
                          <p className="tiny">
                            {formatDate(req.requestedAt, lang)}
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
                                  pick(
                                    lang,
                                    `Đã cấp mã khôi phục 1 lần cho ${res.username}: ${res.recoveryCode}`,
                                    `Выдан одноразовый код для ${res.username}: ${res.recoveryCode}`,
                                  ),
                              )
                            }
                          >
                            {pick(lang, "Cấp mã khôi phục", "Выдать код")}
                          </button>
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() =>
                              mutate(
                                "users",
                                { action: "dismiss-reset", id: req.userId },
                                pick(
                                  lang,
                                  "Đã bỏ qua yêu cầu đặt lại mật khẩu.",
                                  "Заявка на сброс пароля отклонена.",
                                ),
                              )
                            }
                          >
                            {pick(lang, "Bỏ qua", "Отклонить")}
                          </button>
                        </div>
                      </article>
                    ))}
                  </section>
                )}
                <section className="panel admin-item">
                  <h2>{pick(lang, "Thêm tài khoản", "Добавить аккаунт")}</h2>
                  <form
                    className="admin-actions"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (
                        await mutate(
                          "users",
                          { action: "create", ...newUser },
                          pick(lang, "Đã tạo tài khoản.", "Аккаунт создан."),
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
                      {pick(lang, "Tên đăng nhập", "Логин")}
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
                      {pick(lang, "Mật khẩu", "Пароль")}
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
                      {pick(lang, "Vai trò", "Роль")}
                      <select
                        value={newUser.role}
                        onChange={(e) =>
                          setNewUser({ ...newUser, role: e.target.value })
                        }
                      >
                        {getRoleOptions(lang)}
                      </select>
                    </label>
                    <button className="primary" disabled={busy}>
                      {pick(lang, "Tạo tài khoản", "Создать")}
                    </button>
                  </form>
                  <p className="tiny">
                    {pick(
                      lang,
                      "Khóa, đổi quyền hoặc đặt lại mật khẩu sẽ thu hồi các phiên đăng nhập cũ. Không thể tự khóa hoặc bỏ quyền quản trị của mình.",
                      "Блокировка, смена роли или сброс пароля завершают старые сеансы. Нельзя заблокировать или лишить прав самого себя.",
                    )}
                  </p>
                </section>
                <p>
                  {pick(
                    lang,
                    `${data.users.length} tài khoản`,
                    `Аккаунтов: ${data.users.length}`,
                  )}
                </p>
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
                  {pick(
                    lang,
                    `${data.total} đề · Ẩn đề khỏi kho luyện và khôi phục bất cứ lúc nào. Bài làm đã nộp được giữ nguyên.`,
                    `Тестов: ${data.total} · Тест можно скрыть из каталога и вернуть в любой момент; сданные попытки сохраняются.`,
                  )}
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
                  {pick(
                    lang,
                    `${data.total} câu hỏi · Xem nội dung và đáp án của ngân hàng câu hỏi dùng chung.`,
                    `Вопросов: ${data.total} · Просмотр заданий и ключей общего банка.`,
                  )}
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
                  {pick(
                    lang,
                    `${data.total} bài đã nộp · Quản trị viên có thể xem kết quả của mọi tài khoản.`,
                    `Попыток: ${data.total} · Администратор видит результаты всех аккаунтов.`,
                  )}
                </p>
                <div className="panel">
                  {data.rows.map((row) => (
                    <article className="admin-item admin-attempt" key={row.id}>
                      <div>
                        <h3>
                          {row.username} · {row.title}
                        </h3>
                        <p className="tiny">
                          {row.level} ·{" "}
                          {pick(lang, `${row.count} câu`, `${row.count} вопр.`)}{" "}
                          ·{" "}
                          {row.sessionMode === "exam"
                            ? pick(lang, "Thi", "Экзамен")
                            : pick(lang, "Luyện tập", "Тренировка")}{" "}
                          · {formatDate(row.date, lang)}
                        </p>
                        <strong>
                          {row.score ??
                            pick(lang, "Chờ đánh giá", "Ожидает оценки")}
                          /100
                        </strong>
                      </div>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => inspect("attempts", row.id)}
                      >
                        {pick(lang, "Xem bài làm", "Открыть")}
                      </button>
                    </article>
                  ))}
                </div>
              </>
            )}
            {section === "settings" && (
              <section className="panel admin-item">
                <h2>
                  {pick(lang, "Trạng thái hệ thống", "Состояние системы")}
                </h2>
                <dl className="admin-system">
                  <dt>MongoDB</dt>
                  <dd>
                    {data.dbConnected
                      ? pick(lang, "Đã kết nối", "Подключено")
                      : pick(lang, "Chưa kết nối", "Не подключено")}
                  </dd>
                  <dt>OpenAI API</dt>
                  <dd>
                    {data.aiConfigured
                      ? pick(
                          lang,
                          "Đã cấu hình khóa · Chưa kiểm tra credit",
                          "Ключ задан · Баланс не проверялся",
                        )
                      : pick(lang, "Chưa cấu hình", "Не настроено")}
                  </dd>
                  <dt>{pick(lang, "Model ra đề", "Модель ИИ")}</dt>
                  <dd>{data.model}</dd>
                  <dt>{pick(lang, "Phiên đăng nhập", "Срок сеанса")}</dt>
                  <dd>
                    {pick(
                      lang,
                      `${data.sessionHours} giờ`,
                      `${data.sessionHours} ч`,
                    )}
                  </dd>
                </dl>
                <p className="tiny">
                  {pick(
                    lang,
                    "Kết nối DB được cấu hình trong appsettings.local.json. AI được cấu hình trong .env.local. Thay đổi các file này rồi khởi động lại ứng dụng để áp dụng.",
                    "Подключение к БД задаётся в appsettings.local.json, настройки ИИ — в .env.local. После изменений перезапустите приложение.",
                  )}
                </p>
              </section>
            )}
            {["exams", "questions", "attempts"].includes(section) && (
              <>
                {!data.rows.length && (
                  <p className="panel empty">
                    {pick(
                      lang,
                      "Chưa có dữ liệu phù hợp.",
                      "Подходящих записей нет.",
                    )}
                  </p>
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
