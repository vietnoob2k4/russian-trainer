"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { formatDate } from "@/lib/client/constants";
import { hasPermissions, roleName } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "@/components/admin/admin-list-chrome";

const CATEGORY_OPTIONS = [
  { id: "lesson", vi: "Nội dung bài học / bài viết", ru: "Материал / статья" },
  { id: "exam", vi: "Đề thi & Bài tập", ru: "Тесты и задания" },
  { id: "bug", vi: "Báo lỗi kỹ thuật", ru: "Техническая ошибка" },
  { id: "feature", vi: "Đề xuất tính năng mới", ru: "Идея / функция" },
  { id: "report", vi: "Phản ánh / Khiếu nại", ru: "Жалоба / обращение" },
  { id: "other", vi: "Vấn đề khác", ru: "Другое" },
];

function categoryLabel(id, lang) {
  const found = CATEGORY_OPTIONS.find((item) => item.id === id);
  return found ? pick(lang, found.vi, found.ru) : id;
}

function pagePresetsForUser(user, lang) {
  const isBlogger =
    hasPermissions(user, ["BLOG_VIEW"]) &&
    !hasPermissions(user, ["EXAM_GENERATE"]);
  const isTeacher =
    hasPermissions(user, ["EXAM_GENERATE"]) ||
    hasPermissions(user, ["EXAM_VIEW"]);
  if (isBlogger) {
    return [
      [
        "/admin/posts",
        pick(lang, "Quản lý & duyệt bài viết", "Модерация статей"),
      ],
      ["/", pick(lang, "Trang Blog công khai", "Публичный блог")],
      ["/admin", pick(lang, "Bảng thống kê tổng quan", "Панель статистики")],
      ["/messages", pick(lang, "Tin nhắn trực tuyến", "Сообщения")],
      ["/profile", pick(lang, "Thông tin cá nhân", "Личный профиль")],
    ];
  }
  if (isTeacher) {
    return [
      ["/practice", pick(lang, "Tạo đề & Luyện tập", "Создание тестов")],
      ["/library", pick(lang, "Kho đề đã lưu", "Банк тестов")],
      [
        "/admin/exercises",
        pick(lang, "Quản lý bài tập & câu hỏi", "Задания и банк"),
      ],
      ["/portal", pick(lang, "Trang chính", "Главная страница")],
      ["/", pick(lang, "Blog tiếng Nga", "Блог о русском")],
    ];
  }
  return [
    ["/portal", pick(lang, "Trang chính học viên", "Главная ученика")],
    ["/practice", pick(lang, "Luyện tập tiếng Nga", "Тренировка")],
    ["/library", pick(lang, "Kho đề đã lưu", "Банк тестов")],
    ["/history", pick(lang, "Lịch sử làm bài", "История попыток")],
    ["/", pick(lang, "Blog tiếng Nga", "Блог о русском")],
  ];
}

export function FeedbackScreen() {
  const { user, lang } = useTrainer();
  const isBlogger =
    hasPermissions(user, ["BLOG_VIEW"]) &&
    !hasPermissions(user, ["EXAM_GENERATE"]);
  const isTeacher =
    hasPermissions(user, ["EXAM_GENERATE"]) ||
    hasPermissions(user, ["EXAM_VIEW"]);

  const presets = pagePresetsForUser(user, lang);
  const [kind, setKind] = useState("feedback");
  const [category, setCategory] = useState(
    isBlogger ? "lesson" : isTeacher ? "exam" : "lesson",
  );
  const [pageRef, setPageRef] = useState(presets[0][0]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  const [stateTab, setStateTab] = useState("all");
  const [showSearch, setShowSearch] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [listData, setListData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(0);
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadMine = useCallback(async () => {
    if (!user || user.isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const qs = new URLSearchParams({
        state: stateTab,
        search: debouncedSearch,
        offset: String(page * pageSize),
        limit: String(pageSize),
      });
      const res = await fetch(`/api/feedback?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error ||
            pick(
              lang,
              "Không tải được lịch sử góp ý.",
              "Не удалось загрузить обращения.",
            ),
        );
      }
      setListData(data);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, lang, page, pageSize, stateTab, user]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  if (user?.isAdmin) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>
          {pick(
            lang,
            "Quản trị viên xử lý góp ý tại mục Quản trị góp ý",
            "Администратор работает с обращениями в разделе управления",
          )}
        </h1>
        <Link href="/admin/feedback" className="admin-btn-primary">
          {pick(lang, "Mở Góp ý bạn đọc →", "Открыть отзывы →")}
        </Link>
      </section>
    );
  }

  const primaryRole = (user?.roles || []).find((r) => r.code !== "student");
  const roleLabel = primaryRole
    ? roleName(primaryRole, lang)
    : pick(lang, "Học viên", "Ученик");

  const roleHint = isBlogger
    ? pick(
        lang,
        "Gửi góp ý biên tập, phản ánh sai sót bài viết hoặc báo lỗi công cụ xuất bản tới quản trị viên.",
        "Отправляйте замечания по статьям, редактированию или технические вопросы администратору.",
      )
    : isTeacher
      ? pick(
          lang,
          "Phản ánh chất lượng đề thi, câu hỏi AI hoặc đề xuất tính năng hỗ trợ giảng dạy.",
          "Сообщайте о неточностях в тестах и предлагайте улучшения для преподавания.",
        )
      : pick(
          lang,
          "Góp ý bài học, phản ánh đáp án/chấm điểm hoặc báo lỗi để đội ngũ Russo hỗ trợ kịp thời.",
          "Делитесь отзывами об уроках, сообщайте об ошибках проверки или задавайте вопросы команде Russo.",
        );

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanMsg = message.trim();
    if (cleanMsg.length < 3) {
      setSubmitError(
        pick(
          lang,
          "Vui lòng nhập nội dung tối thiểu 3 ký tự.",
          "Введите минимум 3 символа.",
        ),
      );
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    setSubmitSuccess("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          category,
          title: title.trim(),
          message: cleanMsg,
          contact: contact.trim(),
          page: pageRef,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error ||
            pick(
              lang,
              "Không gửi được phản hồi. Hãy thử lại.",
              "Не удалось отправить обращение.",
            ),
        );
      }
      setTitle("");
      setMessage("");
      setContact("");
      setSubmitSuccess(
        kind === "report"
          ? pick(
              lang,
              "✓ Đã gửi phản ánh tới quản trị viên. Bạn có thể theo dõi trạng thái xử lý ngay bên dưới.",
              "✓ Обращение отправлено администратору. Статус отображается ниже.",
            )
          : pick(
              lang,
              "✓ Cảm ơn bạn! Góp ý đã được ghi nhận.",
              "✓ Спасибо! Ваш отзыв сохранён.",
            ),
      );
      setPage(0);
      await loadMine();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const counts = listData?.tabCounts || { all: 0, new: 0, done: 0 };
  const rows = listData?.rows || [];

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Góp ý & Phản ánh", "Отзывы и обращения")}
        badge={roleLabel}
        lang={lang}
      >
        <span className="admin-muted-note">
          {pick(
            lang,
            `${counts.new} chờ xử lý · ${counts.done} đã xử lý`,
            `${counts.new} на рассмотрении · ${counts.done} решено`,
          )}
        </span>
      </AdminListBar>

      <div className="fb-workspace-grid">
        <section className="admin-card fb-compose-card">
          <div className="fb-card-head">
            <div>
              <span className="admin-eyebrow">
                {pick(lang, "GỬI PHẢN HỒI MỚI", "НОВОЕ ОБРАЩЕНИЕ")}
              </span>
              <h2>
                {kind === "report"
                  ? pick(
                      lang,
                      "Phản ánh sự cố / sai sót",
                      "Сообщить о проблеме",
                    )
                  : pick(
                      lang,
                      "Đóng góp ý kiến xây dựng",
                      "Поделиться отзывом",
                    )}
              </h2>
            </div>
            <div className="admin-segmented" role="group">
              <button
                type="button"
                className={kind === "feedback" ? "active" : ""}
                onClick={() => {
                  setKind("feedback");
                  if (category === "report" || category === "bug") {
                    setCategory(isTeacher ? "exam" : "lesson");
                  }
                }}
              >
                {pick(lang, "Góp ý", "Отзыв")}
              </button>
              <button
                type="button"
                className={kind === "report" ? "active" : ""}
                onClick={() => {
                  setKind("report");
                  if (category === "feature") setCategory("report");
                }}
              >
                {pick(lang, "Phản ánh", "Жалоба / ошибка")}
              </button>
            </div>
          </div>

          <p className="fb-role-hint">{roleHint}</p>

          {submitError && (
            <div className="admin-alert is-error" role="alert">
              {submitError}
            </div>
          )}
          {submitSuccess && (
            <div className="admin-alert is-success" role="status">
              {submitSuccess}
            </div>
          )}

          <form className="fb-compose-form" onSubmit={handleSubmit}>
            <div className="fb-two-cols">
              <label className="admin-field">
                <span>{pick(lang, "Phân loại", "Категория")}</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {pick(lang, opt.vi, opt.ru)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-field">
                <span>{pick(lang, "Khu vực liên quan", "Раздел")}</span>
                <select
                  value={pageRef}
                  onChange={(e) => setPageRef(e.target.value)}
                >
                  {presets.map(([path, label]) => (
                    <option key={path} value={path}>
                      {label} ({path})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="admin-field">
              <span>
                {pick(
                  lang,
                  "Tiêu đề tóm tắt (không bắt buộc)",
                  "Краткий заголовок (необязательно)",
                )}
              </span>
              <input
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  kind === "report"
                    ? pick(
                        lang,
                        "Ví dụ: Câu số 12 bài A2 bị sai đáp án / Lỗi đăng bài…",
                        "Например: Ошибка в ответе задания А2…",
                      )
                    : pick(
                        lang,
                        "Ví dụ: Đề xuất thêm phần phát âm chậm câu mẫu…",
                        "Например: Идея по улучшению раздела…",
                      )
                }
              />
            </label>

            <label className="admin-field">
              <div className="fb-field-row">
                <span>
                  {pick(lang, "Nội dung chi tiết *", "Подробное описание *")}
                </span>
                <small>{message.length}/1000</small>
              </div>
              <textarea
                rows={5}
                maxLength={1000}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={pick(
                  lang,
                  "Mô tả rõ nội dung góp ý, bước gặp lỗi hoặc vấn đề cần phản ánh…",
                  "Опишите ситуацию или предложение как можно подробнее…",
                )}
              />
            </label>

            <label className="admin-field">
              <span>
                {pick(
                  lang,
                  "Kênh liên hệ thêm (email / Zalo, không bắt buộc)",
                  "Контакт для связи (необязательно)",
                )}
              </span>
              <input
                type="text"
                maxLength={120}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder={pick(
                  lang,
                  "Để trống nếu chỉ cần nhận phản hồi trên hệ thống",
                  "Оставьте пустым для ответа в системе",
                )}
              />
            </label>

            <div className="fb-submit-row">
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={submitting}
              >
                {submitting
                  ? pick(lang, "Đang gửi…", "Отправка…")
                  : kind === "report"
                    ? pick(lang, "Gửi phản ánh", "Отправить обращение")
                    : pick(lang, "Gửi góp ý", "Отправить отзыв")}
              </button>
            </div>
          </form>
        </section>

        <section className="admin-card admin-panel-card fb-history-card">
          <div className="fb-history-head">
            <div>
              <span className="admin-eyebrow">
                {pick(lang, "THEO DÕI TIẾN ĐỘ", "МОИ ОБРАЩЕНИЯ")}
              </span>
              <h2>
                {pick(
                  lang,
                  "Góp ý & Phản ánh đã gửi",
                  "История моих обращений",
                )}
              </h2>
            </div>
            <AdminSearchToggleButton
              open={showSearch}
              onToggle={() => setShowSearch((v) => !v)}
              activeCount={searchInput.trim() ? 1 : 0}
              lang={lang}
            />
          </div>

          <AdminSearchCard
            open={showSearch}
            lang={lang}
            onSubmit={() => {
              setDebouncedSearch(searchInput);
              setPage(0);
            }}
            onReset={() => {
              setSearchInput("");
              setDebouncedSearch("");
              setPage(0);
            }}
          >
            <label className="admin-horiz-field">
              <span>{pick(lang, "Từ khóa", "Поиск")}</span>
              <input
                type="search"
                maxLength={120}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={pick(
                  lang,
                  "Tiêu đề, nội dung, phản hồi…",
                  "Тема, текст, ответ…",
                )}
              />
            </label>
          </AdminSearchCard>

          <div className="admin-underline-tabs" role="tablist">
            {[
              ["all", "Tất cả", "Все", counts.all],
              ["new", "Chờ xử lý", "На рассмотрении", counts.new],
              ["done", "Đã xử lý", "Решено", counts.done],
            ].map(([id, vi, ru, count]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={stateTab === id}
                className={`admin-underline-tab${stateTab === id ? " active" : ""}`}
                onClick={() => {
                  setStateTab(id);
                  setPage(0);
                }}
              >
                <span>{pick(lang, vi, ru)}</span>
                <span className="admin-tab-count">{count}</span>
              </button>
            ))}
          </div>

          {loadError && (
            <div className="admin-alert is-error" role="alert">
              <span>{loadError}</span>
              <button
                type="button"
                className="admin-btn-link"
                onClick={loadMine}
              >
                {pick(lang, "Thử lại", "Повторить")}
              </button>
            </div>
          )}

          {loading && !listData ? (
            <div className="admin-table-skeleton" aria-busy="true">
              {pick(lang, "Đang tải lịch sử…", "Загрузка истории…")}
            </div>
          ) : !rows.length ? (
            <div className="admin-empty-mini">
              <p>
                {debouncedSearch.trim()
                  ? pick(
                      lang,
                      "Không có góp ý nào khớp từ khóa.",
                      "По этому запросу обращений нет.",
                    )
                  : pick(
                      lang,
                      "Bạn chưa có góp ý hay phản ánh nào trong mục này.",
                      "В этом списке пока нет обращений.",
                    )}
              </p>
            </div>
          ) : (
            <div className="fb-history-list">
              {rows.map((item) => {
                const isDone = item.status === "done";
                const isReport =
                  item.kind === "report" ||
                  item.category === "report" ||
                  item.category === "bug";
                return (
                  <article className="fb-history-item" key={item.id}>
                    <div className="fb-history-top">
                      <div className="fb-history-badges">
                        <span
                          className={`admin-chip${isReport ? " is-report" : ""}`}
                        >
                          {isReport
                            ? pick(lang, "Phản ánh", "Обращение")
                            : pick(lang, "Góp ý", "Отзыв")}
                        </span>
                        <span className="admin-chip">
                          {categoryLabel(item.category, lang)}
                        </span>
                        {item.page && (
                          <code className="fb-page-code">{item.page}</code>
                        )}
                      </div>
                      <span
                        className={`admin-status-pill ${isDone ? "is-success" : "is-warning"}`}
                      >
                        {isDone
                          ? pick(lang, "Đã xử lý", "Решено")
                          : pick(lang, "Chờ xử lý", "На рассмотрении")}
                      </span>
                    </div>

                    {item.title && (
                      <h3 className="fb-item-title">{item.title}</h3>
                    )}
                    <p className="fb-item-msg">{item.message}</p>

                    {item.adminReply && (
                      <div className="fb-admin-reply">
                        <strong>
                          {pick(
                            lang,
                            "Phản hồi từ Quản trị viên:",
                            "Ответ администратора:",
                          )}
                        </strong>
                        <p>{item.adminReply}</p>
                      </div>
                    )}

                    <div className="fb-item-meta">
                      <span>
                        {item.createdAt
                          ? formatDate(item.createdAt, lang)
                          : "—"}
                      </span>
                      {item.contact && (
                        <span>
                          {pick(lang, "Liên hệ:", "Контакт:")} {item.contact}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {listData && (
            <div className="admin-table-footer">
              <Pagination
                page={page}
                total={listData.total}
                pageSize={pageSize}
                rowCount={rows.length}
                itemLabel={pick(lang, "mục", "записей")}
                hasMore={!!listData.hasMore}
                disabled={loading}
                onChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(0);
                }}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
