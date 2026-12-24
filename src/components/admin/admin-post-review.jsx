"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { PostStatusBadge } from "./admin-status-badge";

export function AdminPostReviewScreen({ slug }) {
  const router = useRouter();
  const { api, can, lang } = useTrainer();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [contentLang, setContentLang] = useState("vi");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [reasonModal, setReasonModal] = useState(null); // "reject" | "hide" | null
  const [reason, setReason] = useState("");

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await api("/api/admin/blog", {
        action: "detail",
        id: decodeURIComponent(slug),
      });
      setPost(res.post);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, slug]);

  useEffect(() => {
    if (can("BLOG_VIEW")) loadDetail();
    else setLoading(false);
  }, [can, loadDetail]);

  async function handleApprove() {
    if (!post) return;
    setSubmitting(true);
    setActionError("");
    setActionMessage("");
    try {
      const res = await api("/api/admin/blog", {
        action: "approve",
        id: post.slug,
        expectedVersion: post.version,
      });
      setPost(res.post);
      setActionMessage(
        pick(
          lang,
          "✓ Đã duyệt và xuất bản bài viết thành công.",
          "✓ Статья одобрена и опубликована.",
        ),
      );
      window.dispatchEvent(new CustomEvent("russo-admin-pending-refresh"));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setSubmitting(true);
    setActionError("");
    try {
      await api("/api/admin/blog", { action: "delete", id: post.slug });
      window.dispatchEvent(new CustomEvent("russo-admin-pending-refresh"));
      router.push("/admin/posts");
    } catch (err) {
      setConfirmDelete(false);
      setActionError(err.message);
      setSubmitting(false);
    }
  }

  async function handleReasonSubmit(e) {
    e.preventDefault();
    if (!post || !reasonModal) return;
    const clean = reason.trim();
    if (clean.length < 10 || clean.length > 1000) {
      setActionError(
        pick(
          lang,
          "Lý do cần từ 10 đến 1000 ký tự.",
          "Причина должна содержать 10–1000 символов.",
        ),
      );
      return;
    }
    setSubmitting(true);
    setActionError("");
    setActionMessage("");
    try {
      const res = await api("/api/admin/blog", {
        action: reasonModal,
        id: post.slug,
        expectedVersion: post.version,
        reason: clean,
      });
      setPost(res.post);
      setReasonModal(null);
      setReason("");
      setActionMessage(
        reasonModal === "reject"
          ? post.status === "published"
            ? pick(
                lang,
                "✓ Đã từ chối bản sửa. Bài đang xuất bản được giữ nguyên.",
                "✓ Правки отклонены. Опубликованная статья не изменилась.",
              )
            : pick(lang, "✓ Đã từ chối bài viết.", "✓ Статья отклонена.")
          : pick(
              lang,
              "✓ Đã ẩn bài viết khỏi trang công khai.",
              "✓ Статья скрыта.",
            ),
      );
      window.dispatchEvent(new CustomEvent("russo-admin-pending-refresh"));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!can("BLOG_VIEW")) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>{pick(lang, "Không có quyền xem bài viết", "Нет доступа")}</h1>
      </section>
    );
  }

  if (loading && !post) {
    return (
      <section className="admin-card admin-empty-state" aria-busy="true">
        <p>{pick(lang, "Đang tải nội dung bài viết…", "Загрузка статьи…")}</p>
      </section>
    );
  }

  if (loadError && !post) {
    return (
      <div className="admin-page-stack">
        <Link href="/admin/posts" className="admin-link-action">
          ← {pick(lang, "Quay lại danh sách", "Назад к списку")}
        </Link>
        <div className="admin-alert is-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="admin-btn-link" onClick={loadDetail}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      </div>
    );
  }

  if (!post) return null;

  const rev = post.pendingRevision;
  const activeTitle =
    contentLang === "ru"
      ? rev?.titleRu || post.titleRu || post.titleVi
      : rev?.titleVi || post.titleVi;
  const activeExcerpt =
    contentLang === "ru"
      ? rev?.excerptRu || post.excerptRu || post.excerptVi
      : rev?.excerptVi || post.excerptVi;
  const activeSections =
    contentLang === "ru"
      ? rev?.sectionsRu?.length
        ? rev.sectionsRu
        : post.sectionsRu
      : rev?.sectionsVi?.length
        ? rev.sectionsVi
        : post.sectionsVi;
  const canModerate = can("BLOG_MODERATE");
  const canApprove =
    canModerate && (post.status === "pending" || !!post.pendingRevision);
  const canReject =
    canModerate &&
    (post.status === "pending" || (post.status === "published" && !!rev));
  // A moderator settles the author's waiting edit before changing the article.
  const canEdit = can("BLOG_UPDATE") && (!canModerate || !rev);
  const canDelete = can("BLOG_DELETE");
  const canHide = canModerate && post.status === "published";

  return (
    <div className="admin-page-stack admin-review-page">
      <div className="admin-review-topbar">
        <Link href="/admin/posts" className="admin-link-action">
          ← {pick(lang, "Danh sách bài viết", "К списку статей")}
        </Link>
        <div className="admin-review-badges">
          <PostStatusBadge status={post.status} lang={lang} />
          <span className="admin-chip">v{post.version || 1}</span>
          <span className="admin-chip">{post.level}</span>
        </div>
      </div>

      {actionMessage && (
        <div className="admin-alert is-success" role="status">
          {actionMessage}
        </div>
      )}
      {actionError && (
        <div className="admin-alert is-error" role="alert">
          <span>{actionError}</span>
          <button type="button" className="admin-btn-link" onClick={loadDetail}>
            {pick(lang, "Tải lại phiên bản mới", "Обновить")}
          </button>
        </div>
      )}
      {rev && (
        <div className="admin-alert is-warning" role="status">
          {pick(
            lang,
            "Bài viết đã xuất bản này đang có bản sửa chờ duyệt. Nội dung bên dưới hiển thị bản sửa sắp áp dụng.",
            "У опубликованной статьи есть правки на проверке. Ниже показана новая ревизия.",
          )}
        </div>
      )}

      <div className="admin-review-grid">
        <article className="admin-card admin-review-main">
          <div className="admin-review-lang-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={contentLang === "vi"}
              className={`admin-status-tab${contentLang === "vi" ? " active" : ""}`}
              onClick={() => setContentLang("vi")}
            >
              {pick(lang, "Nội dung Tiếng Việt", "Версия (VI)")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={contentLang === "ru"}
              className={`admin-status-tab${contentLang === "ru" ? " active" : ""}`}
              onClick={() => setContentLang("ru")}
            >
              {pick(lang, "Nội dung Tiếng Nga", "Версия (RU)")}
            </button>
          </div>

          <header className="admin-review-article-head">
            <span className="admin-chip">
              {contentLang === "ru"
                ? post.categoryLabelRu || post.categoryLabel
                : post.categoryLabel}
            </span>
            <h1>{activeTitle}</h1>
            <p className="admin-review-excerpt">{activeExcerpt}</p>
            {(rev?.previewRu || post.previewRu) && (
              <div className="admin-review-preview-ru" lang="ru">
                «{rev?.previewRu || post.previewRu}»
              </div>
            )}
          </header>

          <div className="admin-review-sections">
            {(activeSections || []).map((sec, idx) => (
              <section key={idx} className="admin-review-section">
                <h2>{sec.heading}</h2>
                {(sec.paragraphs || []).map((para, pIdx) => (
                  <p key={pIdx}>{para}</p>
                ))}
                {Array.isArray(sec.examples) && sec.examples.length > 0 && (
                  <div className="admin-review-examples">
                    {sec.examples.map((row, eIdx) => (
                      <div key={eIdx} className="admin-review-example-row">
                        <strong lang="ru">{row[0]}</strong>
                        <span>{row[1]}</span>
                        {row[2] && <em lang="ru">{row[2]}</em>}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        </article>

        <aside className="admin-review-side">
          <section className="admin-card admin-panel-card">
            <h2>{pick(lang, "Thông tin kiểm duyệt", "Сведения")}</h2>
            <dl className="admin-info-kv is-vertical">
              <div>
                <dt>{pick(lang, "Định danh (Slug)", "Slug")}</dt>
                <dd>{post.slug}</dd>
              </div>
              <div>
                <dt>{pick(lang, "Tác giả", "Автор")}</dt>
                <dd>
                  {post.authorName ||
                    pick(lang, "Chưa có thông tin", "Не указан")}
                </dd>
              </div>
              <div>
                <dt>{pick(lang, "Ngày gửi duyệt", "Дата отправки")}</dt>
                <dd>
                  {post.submittedAt
                    ? formatDate(post.submittedAt, lang)
                    : pick(lang, "Chưa có thông tin", "Нет данных")}
                </dd>
              </div>
              <div>
                <dt>{pick(lang, "Cập nhật lần cuối", "Обновлено")}</dt>
                <dd>
                  {post.updatedAt
                    ? formatDate(post.updatedAt, lang)
                    : post.date ||
                      pick(lang, "Chưa có thông tin", "Нет данных")}
                </dd>
              </div>
              <div>
                <dt>{pick(lang, "Phiên bản", "Версия")}</dt>
                <dd>v{post.version || 1}</dd>
              </div>
              {post.rejectionReason && (
                <div>
                  <dt>{pick(lang, "Lý do từ chối", "Причина отклонения")}</dt>
                  <dd className="admin-reason-box">{post.rejectionReason}</dd>
                </div>
              )}
              {post.hiddenReason && (
                <div>
                  <dt>{pick(lang, "Lý do ẩn bài", "Причина скрытия")}</dt>
                  <dd className="admin-reason-box">{post.hiddenReason}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="admin-card admin-panel-card">
            <h2>{pick(lang, "Lịch sử xét duyệt", "История проверки")}</h2>
            {!post.reviewHistory?.length ? (
              <p className="admin-muted-note">
                {pick(
                  lang,
                  "Chưa có lịch sử xét duyệt.",
                  "История проверок пуста.",
                )}
              </p>
            ) : (
              <ul className="admin-history-list">
                {[...post.reviewHistory].reverse().map((item, idx) => (
                  <li key={idx}>
                    <div className="admin-history-head">
                      <strong>{item.action.toUpperCase()}</strong>
                      <span>v{item.version}</span>
                    </div>
                    <small>
                      {item.by} · {formatDate(item.at, lang)}
                    </small>
                    {item.reason && <p>{item.reason}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(canApprove || canReject || canHide || canEdit || canDelete) && (
            <div className="admin-review-actions-bar">
              {canApprove && (
                <button
                  type="button"
                  className="admin-btn-primary"
                  disabled={submitting}
                  onClick={handleApprove}
                >
                  {submitting
                    ? pick(lang, "Đang duyệt…", "Сохраняем…")
                    : pick(
                        lang,
                        "Duyệt và xuất bản",
                        "Одобрить и опубликовать",
                      )}
                </button>
              )}
              {canReject && (
                <button
                  type="button"
                  className="admin-btn-outline is-danger"
                  disabled={submitting}
                  onClick={() => {
                    setReason("");
                    setActionError("");
                    setReasonModal("reject");
                  }}
                >
                  {pick(lang, "Từ chối", "Отклонить")}
                </button>
              )}
              {canHide && (
                <button
                  type="button"
                  className="admin-btn-outline"
                  disabled={submitting}
                  onClick={() => {
                    setReason("");
                    setActionError("");
                    setReasonModal("hide");
                  }}
                >
                  {pick(lang, "Ẩn bài viết", "Скрыть статью")}
                </button>
              )}
              {canEdit && (
                <Link
                  href={`/admin/posts/${encodeURIComponent(post.slug)}/edit`}
                  className="admin-btn-outline"
                >
                  {pick(lang, "Sửa bài viết", "Редактировать")}
                </Link>
              )}
              {canDelete && (
                <button
                  type="button"
                  className="admin-btn-text-danger"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                >
                  {pick(lang, "Xóa bài viết", "Удалить статью")}
                </button>
              )}
            </div>
          )}
        </aside>
      </div>

      {confirmDelete && (
        <div className="admin-modal-backdrop" role="presentation">
          <div
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
          >
            <h3 id="delete-modal-title">
              {pick(lang, "Xóa bài viết?", "Удалить статью?")}
            </h3>
            <p>
              {pick(
                lang,
                `"${post.titleVi}" sẽ bị xóa vĩnh viễn.`,
                `«${post.titleRu || post.titleVi}» будет удалена навсегда.`,
              )}
            </p>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={submitting}
                onClick={() => setConfirmDelete(false)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                disabled={submitting}
                onClick={handleDelete}
              >
                {pick(lang, "Xóa", "Удалить")}
              </button>
            </div>
          </div>
        </div>
      )}

      {reasonModal && (
        <div className="admin-modal-backdrop" role="presentation">
          <form
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reason-modal-title"
            onSubmit={handleReasonSubmit}
          >
            <h3 id="reason-modal-title">
              {reasonModal === "reject"
                ? pick(lang, "Từ chối bài viết", "Отклонить статью")
                : pick(lang, "Ẩn bài viết", "Скрыть статью")}
            </h3>
            <p>{post.titleVi}</p>
            <label className="admin-field">
              <span>
                {pick(
                  lang,
                  "Lý do bắt buộc (10–1000 ký tự)",
                  "Обязательная причина (10–1000 символов)",
                )}
              </span>
              <textarea
                required
                minLength={10}
                maxLength={1000}
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={pick(
                  lang,
                  "Nhập lý do cụ thể…",
                  "Укажите подробную причину…",
                )}
              />
            </label>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={submitting}
                onClick={() => setReasonModal(null)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={submitting}
              >
                {submitting
                  ? pick(lang, "Đang lưu…", "Сохраняем…")
                  : pick(lang, "Xác nhận", "Подтвердить")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
