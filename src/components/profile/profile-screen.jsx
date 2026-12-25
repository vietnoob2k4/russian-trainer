"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { AVATAR_FRAMES } from "@/lib/shared/avatar-frames";
import { roleName } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";
import { UserAvatarBadge } from "@/components/layout/user-menu";

const LEVEL_OPTIONS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const AVATAR_TONES = [
  ["crimson", "Đỏ thẫm", "Бордовый", "#9e1c2b"],
  ["forest", "Xanh rừng", "Изумрудный", "#236c57"],
  ["gold", "Vàng đồng", "Золотой", "#b97a16"],
  ["slate", "Xám đá", "Графитовый", "#2b4a59"],
  ["plum", "Mận trầm", "Сливовый", "#6a2a54"],
];

function fileToAvatarDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được tệp ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result || ""));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - side) / 2);
        const sy = Math.floor((img.height - side) / 2);
        const target = Math.min(512, side);
        const canvas = document.createElement("canvas");
        canvas.width = target;
        canvas.height = target;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
        const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
        resolve(canvas.toDataURL(mime, 0.9));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export function ProfileScreen() {
  const {
    user,
    profile,
    updateProfile,
    uploadAvatar,
    removeAvatar,
    setSecurityOpen,
    busy,
    error,
    setError,
    run,
    lang,
  } = useTrainer();
  const fileInputRef = useRef(null);
  const syncedUserRef = useRef("");

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    targetLevel: "A2",
    studyGoal: "",
    bio: "",
    avatarColor: "crimson",
    avatarFrame: "none",
  });
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    if (!profile || !user?.id) return;
    if (syncedUserRef.current === user.id) return;
    syncedUserRef.current = user.id;
    setForm({
      fullName: profile.fullName || "",
      email: profile.email || "",
      phone: profile.phone || "",
      targetLevel: profile.targetLevel || "A2",
      studyGoal: profile.studyGoal || "",
      bio: profile.bio || "",
      avatarColor: profile.avatarColor || "crimson",
      avatarFrame: profile.avatarFrame || "none",
    });
  }, [profile, user?.id]);

  if (!user) return null;

  const roleNames = (user.roles || []).map((r) => roleName(r, lang));
  const previewProfile = { ...profile, ...form };
  const displayName = form.fullName.trim() || user.username;

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setSavedNotice("");
    await run(async () => {
      const dataUrl = await fileToAvatarDataUrl(file);
      await uploadAvatar(dataUrl);
      setSavedNotice(
        pick(
          lang,
          "✓ Đã tải ảnh đại diện lên Cloudinary.",
          "✓ Аватар загружен на Cloudinary.",
        ),
      );
    });
  }

  async function handleRemoveAvatar() {
    setSavedNotice("");
    await run(async () => {
      await removeAvatar();
      setSavedNotice(pick(lang, "✓ Đã gỡ ảnh đại diện.", "✓ Аватар удалён."));
    });
  }

  async function handleFrameSelect(frameId) {
    setError("");
    setSavedNotice("");
    const prevFrame = form.avatarFrame;
    setForm((prev) => ({ ...prev, avatarFrame: frameId }));
    const saved = await run(async () => {
      await updateProfile({ avatarFrame: frameId });
      setSavedNotice(
        pick(
          lang,
          "✓ Đã cập nhật khung ảnh đại diện.",
          "✓ Рамка аватара обновлена.",
        ),
      );
      return true;
    });
    if (!saved) {
      setForm((prev) => ({ ...prev, avatarFrame: prevFrame }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSavedNotice("");
    await run(async () => {
      await updateProfile(form);
      setSavedNotice(
        pick(
          lang,
          "✓ Đã lưu thông tin cá nhân vào tài khoản.",
          "✓ Профиль успешно сохранён.",
        ),
      );
    });
  }

  return (
    <div className="profile-page">
      <div className="eyebrow">
        {pick(lang, "HỒ SƠ NGƯỜI DÙNG", "ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ")}
      </div>
      <div className="profile-head">
        <div>
          <h1>
            {pick(lang, "Thông tin ", "Личный ")}
            <em>{pick(lang, "cá nhân.", "профиль.")}</em>
          </h1>
          <p className="lead">
            {pick(
              lang,
              "Cập nhật tên hiển thị, liên hệ, mục tiêu CEFR và bảo mật tài khoản.",
              "Обновите имя, контакты, целевой уровень CEFR и настройки безопасности.",
            )}
          </p>
        </div>
      </div>

      <div className="profile-layout">
        <aside className="profile-side">
          <section className="panel profile-summary-card">
            <div className="profile-avatar-wrap">
              <UserAvatarBadge profile={previewProfile} user={user} size="xl" />
              <button
                type="button"
                className="profile-avatar-cam"
                disabled={busy}
                aria-label={pick(
                  lang,
                  "Tải ảnh đại diện mới",
                  "Загрузить новый аватар",
                )}
                title={pick(
                  lang,
                  "Tải ảnh đại diện lên Cloudinary",
                  "Загрузить фото на Cloudinary",
                )}
                onClick={() => fileInputRef.current?.click()}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                hidden
                onChange={handleAvatarChange}
              />
            </div>

            <div className="profile-avatar-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                {busy
                  ? pick(lang, "Đang tải…", "Загрузка…")
                  : profile?.avatarUrl
                    ? pick(lang, "Đổi ảnh đại diện", "Сменить фото")
                    : pick(lang, "Tải ảnh đại diện", "Загрузить фото")}
              </button>
              {profile?.avatarUrl && (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={handleRemoveAvatar}
                >
                  {pick(lang, "Gỡ ảnh", "Удалить")}
                </button>
              )}
            </div>

            <h2 className="profile-display-name">{displayName}</h2>
            <p className="profile-username">@{user.username}</p>

            <div className="profile-badges">
              {roleNames.map((name) => (
                <span key={name} className="badge">
                  {name}
                </span>
              ))}
              <span className="badge warn">CEFR {form.targetLevel}</span>
            </div>

            <div className="profile-swatches">
              <span className="tiny">
                {pick(lang, "Màu ảnh đại diện", "Цвет аватара")}
              </span>
              <div
                className="profile-swatch-row"
                role="radiogroup"
                aria-label={pick(lang, "Chọn màu đại diện", "Выбрать цвет")}
              >
                {AVATAR_TONES.map(([id, vi, ru, hex]) => {
                  const selected = form.avatarColor === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={pick(lang, vi, ru)}
                      title={pick(lang, vi, ru)}
                      className={`profile-swatch${selected ? " active" : ""}`}
                      style={{ background: hex }}
                      onClick={() => {
                        setError("");
                        setSavedNotice("");
                        setForm((prev) => ({ ...prev, avatarColor: id }));
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="profile-frames">
              <span className="tiny">
                {pick(lang, "Khung ảnh đại diện", "Рамка аватара")}
              </span>
              <div
                className="profile-frame-grid"
                role="radiogroup"
                aria-label={pick(
                  lang,
                  "Chọn khung ảnh đại diện",
                  "Выбрать рамку аватара",
                )}
              >
                {AVATAR_FRAMES.map((frame) => {
                  const selected = form.avatarFrame === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={busy}
                      className={`profile-frame-option${selected ? " active" : ""}`}
                      onClick={() => handleFrameSelect(frame.id)}
                    >
                      <UserAvatarBadge
                        profile={previewProfile}
                        user={user}
                        size="lg"
                        frameOverride={frame.id}
                      />
                      <span className="profile-frame-label">
                        {pick(lang, frame.vi, frame.ru)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(form.email || form.phone || form.studyGoal) && (
              <dl className="profile-meta-list">
                {form.email && (
                  <div>
                    <dt>Email</dt>
                    <dd>{form.email}</dd>
                  </div>
                )}
                {form.phone && (
                  <div>
                    <dt>{pick(lang, "Liên hệ", "Телефон")}</dt>
                    <dd>{form.phone}</dd>
                  </div>
                )}
                {form.studyGoal && (
                  <div>
                    <dt>{pick(lang, "Mục tiêu", "Цель")}</dt>
                    <dd>{form.studyGoal}</dd>
                  </div>
                )}
              </dl>
            )}
          </section>

          <section className="panel profile-security-card">
            <h3>{pick(lang, "Bảo mật & Mật khẩu", "Безопасность и пароль")}</h3>
            <p className="tiny">
              {pick(
                lang,
                "Đổi mật khẩu đăng nhập hoặc tạo mã khôi phục 1 lần cho tài khoản.",
                "Смените пароль или создайте одноразовый код восстановления.",
              )}
            </p>
            <button
              type="button"
              className="secondary full"
              onClick={() => setSecurityOpen(true)}
            >
              {pick(
                lang,
                "Mở cài đặt bảo mật",
                "Открыть настройки безопасности",
              )}
            </button>
          </section>
        </aside>

        <section className="panel profile-form-card">
          <div className="panel-header">
            <div>
              <h2>{pick(lang, "Chi tiết hồ sơ", "Данные профиля")}</h2>
              <p className="tiny">
                {pick(
                  lang,
                  "Thông tin được lưu riêng cho tài khoản của bạn trong MongoDB.",
                  "Данные сохраняются в вашем аккаунте в MongoDB.",
                )}
              </p>
            </div>
          </div>

          <form className="profile-form" onSubmit={handleSubmit}>
            <div className="profile-form-grid">
              <label>
                {pick(lang, "Họ và tên hiển thị", "Отображаемое имя")}
                <input
                  type="text"
                  maxLength={80}
                  placeholder={pick(
                    lang,
                    "Ví dụ: Nguyễn Minh Anh",
                    "Например: Анна Петрова",
                  )}
                  value={form.fullName}
                  onChange={(e) => {
                    setSavedNotice("");
                    setForm((prev) => ({ ...prev, fullName: e.target.value }));
                  }}
                />
              </label>

              <label>
                {pick(lang, "Tên đăng nhập", "Логин")}
                <input type="text" value={`@${user.username}`} disabled />
              </label>

              <label>
                Email
                <input
                  type="email"
                  maxLength={120}
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => {
                    setSavedNotice("");
                    setForm((prev) => ({ ...prev, email: e.target.value }));
                  }}
                />
              </label>

              <label>
                {pick(lang, "Số điện thoại", "Телефон")}
                <input
                  type="tel"
                  maxLength={30}
                  placeholder={pick(lang, "Không bắt buộc", "Необязательно")}
                  value={form.phone}
                  onChange={(e) => {
                    setSavedNotice("");
                    setForm((prev) => ({ ...prev, phone: e.target.value }));
                  }}
                />
              </label>

              <label>
                {pick(lang, "Trình độ mục tiêu", "Целевой уровень")}
                <select
                  value={form.targetLevel}
                  onChange={(e) => {
                    setSavedNotice("");
                    setForm((prev) => ({
                      ...prev,
                      targetLevel: e.target.value,
                    }));
                  }}
                >
                  {LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {pick(lang, "Mục tiêu học tập", "Цель обучения")}
                <input
                  type="text"
                  maxLength={120}
                  placeholder={pick(
                    lang,
                    "Ví dụ: Giao tiếp & thi TORFL B1",
                    "Например: Разговорная речь и ТРКИ B1",
                  )}
                  value={form.studyGoal}
                  onChange={(e) => {
                    setSavedNotice("");
                    setForm((prev) => ({ ...prev, studyGoal: e.target.value }));
                  }}
                />
              </label>
            </div>

            <label className="profile-bio-field">
              {pick(lang, "Giới thiệu / Ghi chú cá nhân", "О себе / заметки")}
              <textarea
                rows={4}
                maxLength={400}
                placeholder={pick(
                  lang,
                  "Ghi chú thói quen học, khung giờ ôn tập hoặc sở thích…",
                  "Заметки о привычках обучения, расписании или интересах…",
                )}
                value={form.bio}
                onChange={(e) => {
                  setSavedNotice("");
                  setForm((prev) => ({ ...prev, bio: e.target.value }));
                }}
              />
            </label>

            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            {savedNotice && (
              <div className="status-note auth-success-box" role="status">
                {savedNotice}
              </div>
            )}

            <div className="profile-form-footer">
              <span className="tiny">
                {profile?.updatedAt
                  ? pick(
                      lang,
                      `Cập nhật lần cuối: ${new Date(profile.updatedAt).toLocaleString("vi-VN")}`,
                      `Последнее обновление: ${new Date(profile.updatedAt).toLocaleString("ru-RU")}`,
                    )
                  : pick(
                      lang,
                      "Chưa lưu thông tin bổ sung.",
                      "Дополнительные данные ещё не сохранены.",
                    )}
              </span>
              <button className="primary" disabled={busy}>
                {busy
                  ? pick(lang, "Đang lưu…", "Сохраняем…")
                  : pick(lang, "Lưu thông tin cá nhân", "Сохранить профиль")}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
