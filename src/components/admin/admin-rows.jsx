"use client";

import { useState } from "react";
import { formatDate } from "@/lib/client/constants";
import { useTrainer } from "@/providers/trainer-provider";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";

export const roleOf = (u) => (u.isAdmin ? "admin" : u.role);
export const roles = {
  admin: "Quản trị viên",
  teacher: "Người ra đề",
  student: "Người làm bài",
};
export const rolesRu = {
  admin: "Администратор",
  teacher: "Составитель",
  student: "Ученик",
};
export function roleLabel(role, lang) {
  return lang === "ru" ? rolesRu[role] || role : roles[role] || role;
}
export function getRoleOptions(lang) {
  return Object.keys(roles).map((value) => (
    <option key={value} value={value}>
      {roleLabel(value, lang)}
    </option>
  ));
}

export function UserRow({ user, actor, mutate, busy }) {
  const { lang } = useTrainer();
  const [role, setRole] = useState(roleOf(user));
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
            {roleLabel(roleOf(user), lang)} ·{" "}
            {user.disabled
              ? pick(lang, "Đã khóa", "Заблокирован")
              : pick(lang, "Đang hoạt động", "Активен")}{" "}
            · {formatDate(user.createdAt, lang)}
          </p>
        </div>
      </div>
      <div className="admin-actions">
        <label>
          {pick(lang, "Vai trò", "Роль")}
          <select
            aria-label={pick(
              lang,
              `Vai trò ${user.username}`,
              `Роль ${user.username}`,
            )}
            value={role}
            disabled={busy || user.id === actor.id}
            onChange={(e) => setRole(e.target.value)}
          >
            {getRoleOptions(lang)}
          </select>
        </label>
        <button
          className="secondary"
          disabled={busy || role === roleOf(user) || user.id === actor.id}
          onClick={() =>
            mutate(
              "users",
              { action: "update", id: user.id, role, disabled: user.disabled },
              pick(
                lang,
                "Đã cập nhật vai trò; các phiên đăng nhập cũ đã hết hiệu lực.",
                "Роль обновлена; предыдущие сеансы завершены.",
              ),
            )
          }
        >
          {pick(lang, "Lưu vai trò", "Сохранить роль")}
        </button>
        <button
          className="secondary"
          disabled={busy || user.id === actor.id}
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
                  role: roleOf(user),
                  disabled: !user.disabled,
                },
                user.disabled
                  ? pick(
                      lang,
                      "Đã mở khóa tài khoản.",
                      "Аккаунт разблокирован.",
                    )
                  : pick(lang, "Đã khóa tài khoản.", "Аккаунт заблокирован."),
              );
          }}
        >
          {user.disabled
            ? pick(lang, "Mở khóa", "Разблокировать")
            : pick(lang, "Khóa tài khoản", "Заблокировать")}
        </button>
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
      </div>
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
    </article>
  );
}

export function ExamRow({ exam, mutate, inspect, busy }) {
  const { lang } = useTrainer();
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
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <button className="secondary" disabled={busy || title === exam.title}>
          {pick(lang, "Lưu tên", "Сохранить")}
        </button>
        <button
          className="secondary"
          type="button"
          disabled={busy}
          onClick={() => inspect("exams", exam.id)}
        >
          {pick(lang, "Xem câu hỏi & đáp án", "Вопросы и ответы")}
        </button>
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
                : pick(lang, "Đã ẩn đề khỏi kho luyện.", "Тест скрыт из базы."),
            )
          }
        >
          {exam.archived
            ? pick(lang, "Khôi phục đề", "Восстановить")
            : pick(lang, "Ẩn đề", "Скрыть")}
        </button>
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
