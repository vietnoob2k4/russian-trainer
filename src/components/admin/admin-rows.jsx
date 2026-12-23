"use client";

import { useState } from "react";
import { exerciseTypes } from "@/lib/shared/exercise-types";
import { formatDate } from "@/lib/client/constants";

export const roleOf = (u) => (u.isAdmin ? "admin" : u.role);
export const roles = {
  admin: "Quản trị viên",
  teacher: "Người ra đề",
  student: "Người làm bài",
};
export const roleOptions = Object.entries(roles).map(([value, label]) => (
  <option key={value} value={value}>
    {label}
  </option>
));

export function UserRow({ user, actor, mutate, busy }) {
  const [role, setRole] = useState(roleOf(user));
  const [password, setPassword] = useState("");
  return (
    <article className="admin-item">
      <div className="admin-item-heading">
        <div>
          <h3>
            {user.username}{" "}
            {user.id === actor.id && <span className="badge">Bạn</span>}
          </h3>
          <p className="tiny">
            {roles[roleOf(user)]} ·{" "}
            {user.disabled ? "Đã khóa" : "Đang hoạt động"} ·{" "}
            {formatDate(user.createdAt)}
          </p>
        </div>
      </div>
      <div className="admin-actions">
        <label>
          Vai trò
          <select
            aria-label={`Vai trò ${user.username}`}
            value={role}
            disabled={busy || user.id === actor.id}
            onChange={(e) => setRole(e.target.value)}
          >
            {roleOptions}
          </select>
        </label>
        <button
          className="secondary"
          disabled={busy || role === roleOf(user) || user.id === actor.id}
          onClick={() =>
            mutate(
              "users",
              { action: "update", id: user.id, role, disabled: user.disabled },
              "Đã cập nhật vai trò; các phiên đăng nhập cũ đã hết hiệu lực.",
            )
          }
        >
          Lưu vai trò
        </button>
        <button
          className="secondary"
          disabled={busy || user.id === actor.id}
          onClick={() => {
            if (
              user.disabled ||
              window.confirm(
                `Khóa tài khoản ${user.username}? Người dùng sẽ bị đăng xuất.`,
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
                user.disabled ? "Đã mở khóa tài khoản." : "Đã khóa tài khoản.",
              );
          }}
        >
          {user.disabled ? "Mở khóa" : "Khóa tài khoản"}
        </button>
        <button
          className="secondary"
          disabled={busy || user.disabled}
          onClick={() =>
            mutate(
              "users",
              { action: "recovery", id: user.id },
              (res) =>
                `Đã tạo mã khôi phục 1 lần cho ${res.username}: ${res.recoveryCode}`,
            )
          }
        >
          Tạo mã khôi phục
        </button>
      </div>
      <details>
        <summary>Đặt lại mật khẩu</summary>
        <form
          className="admin-actions"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !window.confirm(
                `Đặt lại mật khẩu ${user.username}? Các phiên đăng nhập cũ sẽ hết hiệu lực.`,
              )
            )
              return;
            if (
              await mutate(
                "users",
                { action: "password", id: user.id, password },
                "Đã đặt lại mật khẩu và thu hồi phiên cũ.",
              )
            )
              setPassword("");
          }}
        >
          <label>
            Mật khẩu mới
            <input
              aria-label={`Mật khẩu mới ${user.username}`}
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
            Lưu mật khẩu
          </button>
        </form>
      </details>
    </article>
  );
}

export function ExamRow({ exam, mutate, inspect, busy }) {
  const [title, setTitle] = useState(exam.title);
  return (
    <article className="admin-item">
      <div className="admin-item-heading">
        <div>
          <h3>{exam.title}</h3>
          <p className="tiny">
            {exam.level} · {exam.count} câu · {formatDate(exam.createdAt)} ·{" "}
            {exam.archived ? "Đã ẩn" : "Đang hiển thị"} ·{" "}
            {exam.origin === "sample" ? "Bộ mẫu" : "AI"}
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
            "Đã đổi tên đề.",
          );
        }}
      >
        <label className="admin-grow">
          Tên đề
          <input
            aria-label={`Tên đề ${exam.title}`}
            value={title}
            maxLength={160}
            required
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <button className="secondary" disabled={busy || title === exam.title}>
          Lưu tên
        </button>
        <button
          className="secondary"
          type="button"
          disabled={busy}
          onClick={() => inspect("exams", exam.id)}
        >
          Xem câu hỏi & đáp án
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
                ? "Đã khôi phục đề vào kho luyện."
                : "Đã ẩn đề khỏi kho luyện.",
            )
          }
        >
          {exam.archived ? "Khôi phục đề" : "Ẩn đề"}
        </button>
      </form>
    </article>
  );
}

export function QuestionContent({ question: q, index }) {
  return (
    <article className="admin-question">
      <strong>
        {index !== undefined ? `${index + 1}. ` : ""}
        {q.prompt || "Không tìm thấy câu hỏi"}
      </strong>
      <p className="tiny">{exerciseTypes[q.type]?.label || q.type}</p>
      {q.context && (
        <p className="context" lang="ru">
          {q.context}
        </p>
      )}
      {q.options?.length > 0 && <p lang="ru">{q.options.join(" · ")}</p>}
      <p>
        <b>Đáp án / bài mẫu: </b>
        <span lang="ru">{q.answer || "—"}</span>
      </p>
      {!!q.alternatives?.length && (
        <p>Chấp nhận thêm: {q.alternatives.join(" · ")}</p>
      )}
      {q.audioText && <p lang="ru">Kịch bản nghe: {q.audioText}</p>}
      {q.explanation && <p>{q.explanation}</p>}
      {q.rubric && <p>{q.rubric}</p>}
    </article>
  );
}
