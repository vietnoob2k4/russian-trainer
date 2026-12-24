"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { blogCategoryLabels } from "@/lib/shared/blog-seed-catalog";
import { pick } from "@/lib/shared/i18n";
import { AdminListBar } from "./admin-list-chrome";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
// Same limits as the server, which would otherwise cut the text silently.
const MAX_SECTIONS = 12;
const MAX_PARAGRAPHS = 12;
const MAX_PARAGRAPH = 2000;
const MAX_EXAMPLES = 16;

const emptySection = () => ({ heading: "", text: "", examples: [] });
const EMPTY = {
  titleVi: "",
  titleRu: "",
  excerptVi: "",
  excerptRu: "",
  previewRu: "",
  category: "grammar",
  level: "A1",
  sectionsVi: [emptySection()],
  sectionsRu: [],
};

const toForm = (sections) =>
  (sections || []).map((s) => ({
    heading: s.heading,
    text: (s.paragraphs || []).join("\n\n"),
    examples: (s.examples || []).map((row) =>
      [0, 1, 2].map((i) => row[i] || ""),
    ),
  }));

const fromForm = (sections) =>
  sections.map((s) => ({
    heading: s.heading.trim(),
    paragraphs: s.text
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean),
    examples: s.examples.filter((row) => row.some((cell) => cell.trim())),
  }));

/** The stored article, or its edit in review, as editable fields. */
function formOf(post) {
  const src = { ...post, ...(post.pendingRevision || {}) };
  // Russian fields left empty are stored as copies of the Vietnamese ones.
  const own = (ru, vi) => (ru && ru !== vi ? ru : "");
  const sameSections =
    JSON.stringify(src.sectionsRu) === JSON.stringify(src.sectionsVi);
  return {
    titleVi: src.titleVi || "",
    titleRu: own(src.titleRu, src.titleVi),
    excerptVi: src.excerptVi || "",
    excerptRu: own(src.excerptRu, src.excerptVi),
    previewRu: src.previewRu || "",
    category: src.category,
    level: src.level,
    sectionsVi: toForm(src.sectionsVi),
    sectionsRu: sameSections ? [] : toForm(src.sectionsRu),
  };
}

function SectionsEditor({ sections, onChange, lang }) {
  const patch = (idx, change) =>
    onChange(sections.map((s, i) => (i === idx ? { ...s, ...change } : s)));
  const exampleHints = [
    pick(lang, "Cụm tiếng Nga", "Фраза"),
    pick(lang, "Giải thích", "Пояснение"),
    pick(lang, "Câu ví dụ", "Пример"),
  ];
  return (
    <>
      {sections.map((sec, idx) => (
        <fieldset key={idx} className="admin-post-section">
          <legend>{pick(lang, `Mục ${idx + 1}`, `Раздел ${idx + 1}`)}</legend>
          <label className="admin-field">
            <span>{pick(lang, "Tiêu đề mục", "Заголовок раздела")}</span>
            <input
              required
              maxLength={160}
              value={sec.heading}
              onChange={(e) => patch(idx, { heading: e.target.value })}
            />
          </label>
          <label className="admin-field">
            <span>
              {pick(
                lang,
                "Nội dung (cách một dòng trống để sang đoạn mới)",
                "Текст (пустая строка начинает новый абзац)",
              )}
            </span>
            <textarea
              required
              rows={6}
              value={sec.text}
              onChange={(e) => patch(idx, { text: e.target.value })}
            />
          </label>
          {sec.examples.map((row, rowIdx) => (
            <div key={rowIdx} className="admin-post-example">
              {row.map((cell, col) => (
                <input
                  key={col}
                  aria-label={`${exampleHints[col]} ${rowIdx + 1}`}
                  placeholder={exampleHints[col]}
                  maxLength={col === 0 ? 160 : 260}
                  value={cell}
                  onChange={(e) =>
                    patch(idx, {
                      examples: sec.examples.map((r, i) =>
                        i === rowIdx
                          ? r.map((c, j) => (j === col ? e.target.value : c))
                          : r,
                      ),
                    })
                  }
                />
              ))}
              <button
                type="button"
                className="admin-btn-text-danger"
                onClick={() =>
                  patch(idx, {
                    examples: sec.examples.filter((_, i) => i !== rowIdx),
                  })
                }
              >
                {pick(lang, "Xóa", "Удалить")}
              </button>
            </div>
          ))}
          <div className="admin-post-section-actions">
            {sec.examples.length < MAX_EXAMPLES && (
              <button
                type="button"
                className="admin-btn-link"
                onClick={() =>
                  patch(idx, { examples: [...sec.examples, ["", "", ""]] })
                }
              >
                {pick(lang, "+ Thêm ví dụ", "+ Пример")}
              </button>
            )}
            <button
              type="button"
              className="admin-btn-text-danger"
              onClick={() => onChange(sections.filter((_, i) => i !== idx))}
            >
              {pick(lang, "Xóa mục", "Удалить раздел")}
            </button>
          </div>
        </fieldset>
      ))}
      {sections.length < MAX_SECTIONS && (
        <div>
          <button
            type="button"
            className="admin-btn-outline"
            onClick={() => onChange([...sections, emptySection()])}
          >
            {pick(lang, "+ Thêm mục", "+ Раздел")}
          </button>
        </div>
      )}
    </>
  );
}

/** Writes a new article, or edits the one named by `slug`. */
export function PostEditorScreen({ slug = null }) {
  const router = useRouter();
  const { api, can, lang } = useTrainer();
  const [form, setForm] = useState(EMPTY);
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(!!slug);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const allowed = can(slug ? "BLOG_UPDATE" : "BLOG_CREATE");
  const canModerate = can("BLOG_MODERATE");

  useEffect(() => {
    if (!slug || !allowed) return undefined;
    let live = true;
    api("/api/admin/blog", { action: "detail", id: slug })
      .then((res) => {
        if (!live) return;
        setPost(res.post);
        setForm(formOf(res.post));
      })
      .catch((err) => live && setError(err.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [api, slug, allowed]);

  const backHref = slug
    ? `/admin/posts/${encodeURIComponent(slug)}`
    : "/admin/posts";
  const set = (key) => (e) =>
    setForm((old) => ({ ...old, [key]: e.target.value }));

  // Only what the current state allows: a published article stays published.
  const status = post?.status;
  const actions = canModerate
    ? [
        ...(slug
          ? [[undefined, pick(lang, "Lưu thay đổi", "Сохранить")]]
          : [["draft", pick(lang, "Lưu nháp", "В черновики")]]),
        ...(status === "published"
          ? []
          : [["published", pick(lang, "Lưu & xuất bản", "Опубликовать")]]),
      ]
    : [
        ...(status === "published"
          ? []
          : [["draft", pick(lang, "Lưu nháp", "В черновики")]]),
        ["pending", pick(lang, "Gửi duyệt", "На проверку")],
      ];

  async function handleSubmit(e) {
    e.preventDefault();
    const nextStatus = e.nativeEvent.submitter?.value || undefined;
    const sectionsVi = fromForm(form.sectionsVi);
    const sectionsRu = form.sectionsRu.length
      ? fromForm(form.sectionsRu)
      : sectionsVi;
    setError("");
    if (!sectionsVi.length) {
      setError(
        pick(
          lang,
          "Bài viết cần ít nhất 1 mục nội dung.",
          "Нужен хотя бы один раздел.",
        ),
      );
      return;
    }
    const tooLong = [...sectionsVi, ...sectionsRu].find(
      (s) =>
        s.paragraphs.length > MAX_PARAGRAPHS ||
        s.paragraphs.some((p) => p.length > MAX_PARAGRAPH),
    );
    if (tooLong) {
      setError(
        pick(
          lang,
          `Mục "${tooLong.heading}": tối đa ${MAX_PARAGRAPHS} đoạn, mỗi đoạn không quá ${MAX_PARAGRAPH} ký tự.`,
          `Раздел «${tooLong.heading}»: не более ${MAX_PARAGRAPHS} абзацев по ${MAX_PARAGRAPH} символов.`,
        ),
      );
      return;
    }
    setSaving(true);
    try {
      const res = await api("/api/admin/blog", {
        action: slug ? "update" : "create",
        ...(slug ? { id: slug, expectedVersion: post.version } : {}),
        ...form,
        titleRu: form.titleRu.trim() || form.titleVi,
        excerptRu: form.excerptRu.trim() || form.excerptVi,
        sectionsVi,
        sectionsRu,
        ...(nextStatus ? { status: nextStatus } : {}),
      });
      window.dispatchEvent(new CustomEvent("russo-admin-pending-refresh"));
      router.push(`/admin/posts/${encodeURIComponent(res.post.slug)}`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  if (!allowed) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>{pick(lang, "Không có quyền viết bài", "Нет доступа")}</h1>
      </section>
    );
  }

  const levels = LEVELS.includes(form.level) ? LEVELS : [form.level, ...LEVELS];

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={
          slug
            ? pick(lang, "Sửa bài viết", "Редактирование статьи")
            : pick(lang, "Viết bài mới", "Новая статья")
        }
        parentLabel={pick(lang, "Bài viết", "Статьи")}
        parentHref="/admin/posts"
        lang={lang}
      />

      {error && (
        <div className="admin-alert is-error" role="alert">
          <span>{error}</span>
        </div>
      )}
      {!canModerate && (
        <div className="admin-alert is-warning" role="status">
          {status === "published"
            ? pick(
                lang,
                "Bài đang được xuất bản. Bản sửa chỉ thay thế bài hiện tại sau khi quản trị viên duyệt.",
                "Статья опубликована. Правки появятся после одобрения администратором.",
              )
            : pick(
                lang,
                "Bài viết chỉ hiển thị công khai sau khi quản trị viên duyệt.",
                "Статья появится на сайте после одобрения администратором.",
              )}
        </div>
      )}

      {loading ? (
        <section className="admin-card admin-empty-state" aria-busy="true">
          <p>{pick(lang, "Đang tải bài viết…", "Загрузка статьи…")}</p>
        </section>
      ) : (
        (!slug || post) && (
          <form className="admin-page-stack" onSubmit={handleSubmit}>
            <section className="admin-card admin-panel-card">
              <h2>{pick(lang, "Thông tin chung", "Общие сведения")}</h2>
              <div className="admin-post-meta">
                <label className="admin-field">
                  <span>{pick(lang, "Chuyên mục", "Рубрика")}</span>
                  <select value={form.category} onChange={set("category")}>
                    {Object.entries(blogCategoryLabels).map(([key, item]) => (
                      <option key={key} value={key}>
                        {lang === "ru" ? item.ru : item.vi}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="admin-field">
                  <span>{pick(lang, "Trình độ", "Уровень")}</span>
                  <select value={form.level} onChange={set("level")}>
                    {levels.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </label>
                <label className="admin-field">
                  <span>
                    {pick(
                      lang,
                      "Câu tiếng Nga nổi bật (không bắt buộc)",
                      "Фраза для анонса (необязательно)",
                    )}
                  </span>
                  <input
                    lang="ru"
                    maxLength={240}
                    value={form.previewRu}
                    onChange={set("previewRu")}
                  />
                </label>
              </div>
            </section>

            <section className="admin-card admin-panel-card">
              <h2>{pick(lang, "Nội dung tiếng Việt", "Вьетнамская версия")}</h2>
              <label className="admin-field">
                <span>{pick(lang, "Tiêu đề", "Заголовок")}</span>
                <input
                  required
                  maxLength={200}
                  value={form.titleVi}
                  onChange={set("titleVi")}
                />
              </label>
              <label className="admin-field">
                <span>{pick(lang, "Mô tả ngắn", "Краткое описание")}</span>
                <textarea
                  required
                  rows={2}
                  maxLength={500}
                  value={form.excerptVi}
                  onChange={set("excerptVi")}
                />
              </label>
              <SectionsEditor
                sections={form.sectionsVi}
                onChange={(sectionsVi) =>
                  setForm((old) => ({ ...old, sectionsVi }))
                }
                lang={lang}
              />
            </section>

            <section className="admin-card admin-panel-card">
              <h2>{pick(lang, "Nội dung tiếng Nga", "Русская версия")}</h2>
              <p className="admin-muted-note">
                {pick(
                  lang,
                  "Không bắt buộc. Phần để trống sẽ dùng nội dung tiếng Việt.",
                  "Необязательно. Вместо пустых полей показывается вьетнамский текст.",
                )}
              </p>
              <label className="admin-field">
                <span>{pick(lang, "Tiêu đề", "Заголовок")}</span>
                <input
                  lang="ru"
                  maxLength={200}
                  value={form.titleRu}
                  onChange={set("titleRu")}
                />
              </label>
              <label className="admin-field">
                <span>{pick(lang, "Mô tả ngắn", "Краткое описание")}</span>
                <textarea
                  lang="ru"
                  rows={2}
                  maxLength={500}
                  value={form.excerptRu}
                  onChange={set("excerptRu")}
                />
              </label>
              <SectionsEditor
                sections={form.sectionsRu}
                onChange={(sectionsRu) =>
                  setForm((old) => ({ ...old, sectionsRu }))
                }
                lang={lang}
              />
            </section>

            <div className="admin-modal-actions">
              <Link href={backHref} className="admin-btn-outline">
                {pick(lang, "Hủy", "Отмена")}
              </Link>
              {actions.map(([value, label], idx) => (
                <button
                  key={label}
                  type="submit"
                  value={value || ""}
                  className={
                    idx === actions.length - 1
                      ? "admin-btn-primary"
                      : "admin-btn-outline"
                  }
                  disabled={saving}
                >
                  {label}
                </button>
              ))}
            </div>
          </form>
        )
      )}
    </div>
  );
}
