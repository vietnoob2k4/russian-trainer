"use client";

import { useState } from "react";
import { formatDate } from "@/lib/client/constants";
import { useTrainer } from "@/providers/trainer-provider";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";
import { covers, roleName } from "@/lib/shared/permissions";
import { RolePicker } from "./role-panel";
import { blogCategoryLabels } from "@/lib/shared/blog-seed-catalog";

export function UserRow({ user, roles, actor, mutate, busy }) {
  const { lang, can } = useTrainer();
  const current = user.roles.map((role) => role.code);
  const [selected, setSelected] = useState(current);
  const isSelf = user.id === actor.id;
  const manageable = isSelf || covers(actor, user);
  const canUpdate = can("USER_UPDATE") && manageable;
  const canPassword = can("USER_PASSWORD") && manageable;
  const rolesChanged =
    selected.length !== current.length ||
    !selected.every((code) => current.includes(code));
  const [password, setPassword] = useState("");
  return (
    <article className="admin-item">
      <div className="admin-item-heading">
        <div>
          <h3>
            {user.username}{" "}
            {user.id === actor.id && (
              <span className="badge">{pick(lang, "Bạn", "Вы")}</span>
            )}
          </h3>
          <p className="tiny">
            {user.roles.map((role) => roleName(role, lang)).join(", ")} ·{" "}
            {user.disabled
              ? pick(lang, "Đã khóa", "Заблокирован")
              : user.lockedUntil
                ? pick(
                    lang,
                    "Tạm khóa do nhập sai mật khẩu",
                    "Временно закрыт: неверный пароль",
                  )
                : pick(lang, "Đang hoạt động", "Активен")}{" "}
            · {formatDate(user.createdAt, lang)}
          </p>
        </div>
      </div>
      {canUpdate && !isSelf && (
        <RolePicker
          roles={roles}
          value={selected}
          onChange={setSelected}
          disabled={busy}
        />
      )}
      <div className="admin-actions">
        {canUpdate && !isSelf && (
          <>
            <button
              className="secondary"
              disabled={busy || !rolesChanged || !selected.length}
              onClick={() =>
                mutate(
                  "users",
                  {
                    action: "update",
                    id: user.id,
                    roles: selected,
                    disabled: user.disabled,
                  },
                  pick(
                    lang,
                    "Đã cập nhật vai trò; các phiên đăng nhập cũ đã hết hiệu lực.",
                    "Роли обновлены; предыдущие сеансы завершены.",
                  ),
                )
              }
            >
              {pick(lang, "Lưu vai trò", "Сохранить роли")}
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                if (
                  user.disabled ||
                  window.confirm(
                    pick(
                      lang,
                      `Khóa tài khoản ${user.username}? Người dùng sẽ bị đăng xuất.`,
                      `Заблокировать аккаунт ${user.username}? Пользователь выйдет из системы.`,
                    ),
                  )
                )
                  mutate(
                    "users",
                    {
                      action: "update",
                      id: user.id,
                      roles: current,
                      disabled: !user.disabled,
                    },
                    user.disabled
                      ? pick(
                          lang,
                          "Đã mở khóa tài khoản.",
                          "Аккаунт разблокирован.",
                        )
                      : pick(
                          lang,
                          "Đã khóa tài khoản.",
                          "Аккаунт заблокирован.",
                        ),
                  );
              }}
            >
              {user.disabled
                ? pick(lang, "Mở khóa", "Разблокировать")
                : pick(lang, "Khóa tài khoản", "Заблокировать")}
            </button>
          </>
        )}
        {canUpdate && user.lockedUntil && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              mutate(
                "users",
                { action: "unlock", id: user.id },
                pick(
                  lang,
                  "Đã cho phép đăng nhập lại.",
                  "Вход снова разрешён.",
                ),
              )
            }
          >
            {pick(lang, "Gỡ tạm khóa", "Снять ограничение")}
          </button>
        )}
        {canPassword && (
          <button
            className="secondary"
            disabled={busy || user.disabled}
            onClick={() =>
              mutate("users", { action: "recovery", id: user.id }, (res) =>
                pick(
                  lang,
                  `Đã tạo mã khôi phục 1 lần cho ${res.username}: ${res.recoveryCode}`,
                  `Одноразовый код для ${res.username}: ${res.recoveryCode}`,
                ),
              )
            }
          >
            {pick(lang, "Tạo mã khôi phục", "Код сброса")}
          </button>
        )}
      </div>
      {canPassword && (
        <details>
          <summary>{pick(lang, "Đặt lại mật khẩu", "Сбросить пароль")}</summary>
          <form
            className="admin-actions"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                !window.confirm(
                  pick(
                    lang,
                    `Đặt lại mật khẩu ${user.username}? Các phiên đăng nhập cũ sẽ hết hiệu lực.`,
                    `Сбросить пароль ${user.username}? Предыдущие сеансы завершатся.`,
                  ),
                )
              )
                return;
              if (
                await mutate(
                  "users",
                  { action: "password", id: user.id, password },
                  pick(
                    lang,
                    "Đã đặt lại mật khẩu và thu hồi phiên cũ.",
                    "Пароль сброшен, старые сеансы отозваны.",
                  ),
                )
              )
                setPassword("");
            }}
          >
            <label>
              {pick(lang, "Mật khẩu mới", "Новый пароль")}
              <input
                aria-label={pick(
                  lang,
                  `Mật khẩu mới ${user.username}`,
                  `Новый пароль ${user.username}`,
                )}
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button className="secondary" disabled={busy}>
              {pick(lang, "Lưu mật khẩu", "Сохранить пароль")}
            </button>
          </form>
        </details>
      )}
    </article>
  );
}

export function ExamRow({ exam, mutate, inspect, busy }) {
  const { lang, can } = useTrainer();
  const [title, setTitle] = useState(exam.title);
  return (
    <article className="admin-item">
      <div className="admin-item-heading">
        <div>
          <h3>{exam.title}</h3>
          <p className="tiny">
            {exam.level} ·{" "}
            {pick(lang, `${exam.count} câu`, `${exam.count} вопр.`)} ·{" "}
            {formatDate(exam.createdAt, lang)} ·{" "}
            {exam.archived
              ? pick(lang, "Đã ẩn", "Скрыт")
              : pick(lang, "Đang hiển thị", "Активен")}{" "}
            ·{" "}
            {exam.origin === "sample"
              ? pick(lang, "Bộ mẫu", "Шаблон")
              : pick(lang, "AI", "ИИ")}
          </p>
        </div>
      </div>
      <form
        className="admin-actions"
        onSubmit={(e) => {
          e.preventDefault();
          mutate(
            "exams",
            { action: "update", id: exam.id, title },
            pick(lang, "Đã đổi tên đề.", "Название теста обновлено."),
          );
        }}
      >
        <label className="admin-grow">
          {pick(lang, "Tên đề", "Название теста")}
          <input
            aria-label={pick(
              lang,
              `Tên đề ${exam.title}`,
              `Название теста ${exam.title}`,
            )}
            value={title}
            maxLength={160}
            required
            readOnly={!can("EXAM_MANAGE")}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        {can("EXAM_MANAGE") && (
          <button className="secondary" disabled={busy || title === exam.title}>
            {pick(lang, "Lưu tên", "Сохранить")}
          </button>
        )}
        <button
          className="secondary"
          type="button"
          disabled={busy}
          onClick={() => inspect("exams", exam.id)}
        >
          {pick(lang, "Xem câu hỏi & đáp án", "Вопросы и ответы")}
        </button>
        {can("EXAM_MANAGE") && (
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() =>
              mutate(
                "exams",
                { action: "update", id: exam.id, archived: !exam.archived },
                exam.archived
                  ? pick(
                      lang,
                      "Đã khôi phục đề vào kho luyện.",
                      "Тест восстановлен в базе.",
                    )
                  : pick(
                      lang,
                      "Đã ẩn đề khỏi kho luyện.",
                      "Тест скрыт из базы.",
                    ),
              )
            }
          >
            {exam.archived
              ? pick(lang, "Khôi phục đề", "Восстановить")
              : pick(lang, "Ẩn đề", "Скрыть")}
          </button>
        )}
      </form>
    </article>
  );
}

export function QuestionContent({ question: q, index }) {
  const { lang } = useTrainer();
  return (
    <article className="admin-question">
      <strong>
        {index !== undefined ? `${index + 1}. ` : ""}
        {q.prompt || pick(lang, "Không tìm thấy câu hỏi", "Вопрос не найден")}
      </strong>
      <p className="tiny">{exerciseTypeLabel(q.type, lang) || q.type}</p>
      {q.context && (
        <p className="context" lang="ru">
          {q.context}
        </p>
      )}
      {q.options?.length > 0 && <p lang="ru">{q.options.join(" · ")}</p>}
      <p>
        <b>{pick(lang, "Đáp án / bài mẫu: ", "Ответ / образец: ")}</b>
        <span lang="ru">{q.answer || "—"}</span>
      </p>
      {!!q.alternatives?.length && (
        <p>
          {pick(lang, "Chấp nhận thêm:", "Дополнительные варианты:")}{" "}
          {q.alternatives.join(" · ")}
        </p>
      )}
      {q.audioText && (
        <p lang="ru">
          {pick(lang, "Kịch bản nghe:", "Текст аудио:")} {q.audioText}
        </p>
      )}
      {q.explanation && <p>{q.explanation}</p>}
      {q.rubric && <p>{q.rubric}</p>}
    </article>
  );
}

export function BlogPostRow({ post, mutate, busy }) {
  const { lang, can } = useTrainer();
  const [titleVi, setTitleVi] = useState(post.titleVi || "");
  const [titleRu, setTitleRu] = useState(post.titleRu || "");
  const isPublished = post.published !== false;
  const catLabel =
    blogCategoryLabels[post.category]?.[lang === "ru" ? "ru" : "vi"] ||
    post.categoryLabel;

  return (
    <article className="admin-item">
      <div className="admin-item-heading">
        <div>
          <h3>{lang === "ru" ? post.titleRu || post.titleVi : post.titleVi}</h3>
          <p className="tiny">
            {catLabel} · {post.level} · {post.date} ·{" "}
            {isPublished
              ? pick(lang, "Đang hiển thị", "Опубликовано")
              : pick(lang, "Đã ẩn", "Скрыто")}
            {post.featured ? ` · ${pick(lang, "Nổi bật", "Избранная")}` : ""} ·{" "}
            {post.source === "ai"
              ? "AI"
              : post.source === "admin"
                ? "Admin"
                : pick(lang, "Bộ mẫu", "Базовая")}
          </p>
          <p className="tiny" lang="ru">
            /{post.slug}
          </p>
        </div>
      </div>
      <form
        className="admin-actions"
        onSubmit={(e) => {
          e.preventDefault();
          mutate(
            "blog",
            { action: "update", id: post.slug, titleVi, titleRu },
            pick(lang, "Đã cập nhật tiêu đề bài viết.", "Заголовок обновлён."),
          );
        }}
      >
        <label className="admin-grow">
          {pick(lang, "Tiêu đề (Việt)", "Заголовок (VI)")}
          <input
            value={titleVi}
            maxLength={200}
            readOnly={!can("BLOG_UPDATE")}
            required
            onChange={(e) => setTitleVi(e.target.value)}
          />
        </label>
        <label className="admin-grow">
          {pick(lang, "Tiêu đề (Nga)", "Заголовок (RU)")}
          <input
            value={titleRu}
            maxLength={200}
            readOnly={!can("BLOG_UPDATE")}
            lang="ru"
            onChange={(e) => setTitleRu(e.target.value)}
          />
        </label>
        {can("BLOG_UPDATE") && (
          <>
            <button
              className="secondary"
              disabled={
                busy ||
                (titleVi === post.titleVi && titleRu === (post.titleRu || ""))
              }
            >
              {pick(lang, "Lưu tiêu đề", "Сохранить")}
            </button>
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={() =>
                mutate(
                  "blog",
                  {
                    action: "update",
                    id: post.slug,
                    published: !isPublished,
                  },
                  isPublished
                    ? pick(lang, "Đã ẩn bài viết.", "Статья скрыта.")
                    : pick(
                        lang,
                        "Đã hiển thị bài viết.",
                        "Статья опубликована.",
                      ),
                )
              }
            >
              {isPublished
                ? pick(lang, "Ẩn bài", "Скрыть")
                : pick(lang, "Hiển thị", "Показать")}
            </button>
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={() =>
                mutate(
                  "blog",
                  {
                    action: "update",
                    id: post.slug,
                    featured: !post.featured,
                  },
                  post.featured
                    ? pick(
                        lang,
                        "Đã bỏ đánh dấu nổi bật.",
                        "Снято из избранного.",
                      )
                    : pick(
                        lang,
                        "Đã đặt làm bài nổi bật.",
                        "Отмечено как главное.",
                      ),
                )
              }
            >
              {post.featured
                ? pick(lang, "Bỏ nổi bật", "Убрать отметку")
                : pick(lang, "Nổi bật", "Избранная")}
            </button>
          </>
        )}
        {can("BLOG_DELETE") && (
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  pick(
                    lang,
                    `Xóa vĩnh viễn bài viết "${post.titleVi}"?`,
                    `Удалить статью «${post.titleRu || post.titleVi}»?`,
                  ),
                )
              )
                mutate(
                  "blog",
                  { action: "delete", id: post.slug },
                  pick(lang, "Đã xóa bài viết.", "Статья удалена."),
                );
            }}
          >
            {pick(lang, "Xóa", "Удалить")}
          </button>
        )}
      </form>
    </article>
  );
}

const FEEDBACK_LABELS = {
  lesson: ["Nội dung bài học", "Учебный материал"],
  feature: ["Tính năng", "Функции"],
  bug: ["Báo lỗi", "Ошибка"],
  other: ["Khác", "Другое"],
};

export function FeedbackRow({ item, mutate, busy }) {
  const { lang, can } = useTrainer();
  const cat = FEEDBACK_LABELS[item.category] || FEEDBACK_LABELS.other;
  const isDone = item.status === "done";
  return (
    <article className="admin-row">
      <div className="admin-row-main">
        <div className="admin-row-head">
          <strong>{pick(lang, cat[0], cat[1])}</strong>
          <span className={isDone ? "badge" : "badge warn"}>
            {isDone
              ? pick(lang, "Đã xử lý", "Обработан")
              : pick(lang, "Mới", "Новый")}
          </span>
          {item.username && <span className="badge">@{item.username}</span>}
          {item.contact && <span className="tiny">{item.contact}</span>}
        </div>
        <p style={{ margin: "6px 0", whiteSpace: "pre-wrap" }}>
          {item.message}
        </p>
        <p className="tiny">
          {formatDate(item.createdAt, lang)}
          {item.page ? ` · ${item.page}` : ""}
        </p>
      </div>
      {can("FEEDBACK_MANAGE") && (
        <div className="admin-row-actions">
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() =>
              mutate(
                "feedback",
                {
                  action: "update",
                  id: item.id,
                  status: isDone ? "new" : "done",
                },
                isDone
                  ? pick(lang, "Đã mở lại góp ý.", "Отзыв открыт снова.")
                  : pick(
                      lang,
                      "Đã đánh dấu đã xử lý.",
                      "Отмечено как обработанное.",
                    ),
              )
            }
          >
            {isDone
              ? pick(lang, "Mở lại", "Открыть снова")
              : pick(lang, "Đã xử lý", "Обработан")}
          </button>
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  pick(lang, "Xóa góp ý này?", "Удалить этот отзыв?"),
                )
              )
                mutate(
                  "feedback",
                  { action: "delete", id: item.id },
                  pick(lang, "Đã xóa góp ý.", "Отзыв удалён."),
                );
            }}
          >
            {pick(lang, "Xóa", "Удалить")}
          </button>
        </div>
      )}
    </article>
  );
}
