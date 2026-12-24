"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import { GOOGLE_LOGIN_PATH } from "@/lib/client/google-login";
import { GoogleButton } from "./google-button";
import { LoginMasha } from "./login-masha";

const skillPills = [
  {
    key: "read",
    viLabel: "Đọc hiểu",
    ruLabel: "Чтение",
    icon: (
      <svg
        key="read"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
        <path d="M8 7h8M8 11h8" />
      </svg>
    ),
  },
  {
    key: "listen",
    viLabel: "Nghe hiểu",
    ruLabel: "Аудирование",
    icon: (
      <svg
        key="listen"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 13a8 8 0 0 1 16 0v5a2 2 0 0 1-2 2h-2v-6h4M4 18a2 2 0 0 0 2 2h2v-6H4z" />
      </svg>
    ),
  },
  {
    key: "speak",
    viLabel: "Luyện nói",
    ruLabel: "Говорение",
    icon: (
      <svg
        key="speak"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
      </svg>
    ),
  },
  {
    key: "write",
    viLabel: "Viết câu",
    ruLabel: "Письмо",
    icon: (
      <svg
        key="write"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
      </svg>
    ),
  },
];

const recoveryModes = [
  ["request", "Gửi yêu cầu", "Заявка"],
  ["reset-with-code", "Mã khôi phục", "Код сброса"],
  ["reset-with-master", "Khóa hệ thống", "Мастер-ключ"],
];

function PasswordInput({
  id,
  name,
  autoComplete,
  minLength,
  maxLength,
  value,
  onChange,
  onFocus,
  onBlur,
  onReveal,
  placeholder,
}) {
  const { lang } = useTrainer();
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-password-wrap" onFocus={onFocus} onBlur={onBlur}>
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required
        minLength={minLength}
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        onChange={onChange}
      />
      <button
        type="button"
        className="auth-eye-btn"
        aria-label={
          visible
            ? pick(lang, "Ẩn mật khẩu", "Скрыть пароль")
            : pick(lang, "Hiện mật khẩu", "Показать пароль")
        }
        aria-pressed={visible}
        onClick={() => {
          setVisible(!visible);
          onReveal?.(!visible);
        }}
      >
        {visible ? (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 4.2A10.9 10.9 0 0 1 12 4c5.5 0 9.6 3.5 11 8-0.6 1.9-1.7 3.6-3.2 5M6.6 6.6C4.6 8 3.2 9.9 2 12c1.4 4.5 5.5 8 11 8 1.5 0 2.9-.3 4.2-.8" />
          </svg>
        ) : (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M2 12c1.4-4.5 5.5-8 10-8s8.6 3.5 10 8c-1.4 4.5-5.5 8-10 8s-8.6-3.5-10-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

function ForgotPasswordForm({ onBack }) {
  const { api, run, busy, error, setError, lang } = useTrainer();
  const [mode, setMode] = useState("request");
  const [username, setUsername] = useState("");
  const [note, setNote] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [masterKey, setMasterKey] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [doneMessage, setDoneMessage] = useState("");

  function switchMode(next) {
    setMode(next);
    setDoneMessage("");
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setDoneMessage("");
    if (mode !== "request" && password !== confirm) {
      const input = e.currentTarget.elements.namedItem("forgot-confirm");
      input?.setCustomValidity(
        pick(
          lang,
          "Mật khẩu nhập lại chưa khớp.",
          "Повторный пароль не совпадает.",
        ),
      );
      input?.reportValidity();
      input?.setCustomValidity("");
      return;
    }
    await run(async () => {
      if (mode === "request") {
        await api("/api/auth/forgot-password", {
          action: "request",
          username,
          note,
        });
        setDoneMessage(
          pick(
            lang,
            "Nếu tài khoản tồn tại và đang hoạt động, yêu cầu đặt lại mật khẩu đã được gửi tới quản trị viên.",
            "Если аккаунт существует и активен, запрос на сброс пароля отправлен администратору.",
          ),
        );
        setNote("");
        return;
      }
      await api("/api/auth/forgot-password", {
        action: mode,
        username,
        ...(mode === "reset-with-code" ? { recoveryCode } : { masterKey }),
        password,
      });
      setDoneMessage(
        pick(
          lang,
          "Đã đặt lại mật khẩu thành công. Bạn có thể quay lại đăng nhập bằng mật khẩu mới.",
          "Пароль успешно обновлён. Можете вернуться ко входу с новым паролем.",
        ),
      );
      setRecoveryCode("");
      setMasterKey("");
      setPassword("");
      setConfirm("");
    });
  }

  return (
    <div className="auth-form-pane">
      <div className="auth-form-head">
        <button
          type="button"
          className="auth-inline-back"
          onClick={() => {
            setError("");
            onBack();
          }}
        >
          {pick(lang, "← Quay lại đăng nhập", "← Назад ко входу")}
        </button>
        <div className="eyebrow">
          {pick(lang, "KHÔI PHỤC TÀI KHOẢN", "ВОССТАНОВЛЕНИЕ ДОСТУПА")}
        </div>
        <h1 id="login-heading">
          {pick(lang, "Quên mật khẩu", "Забыли пароль?")}
        </h1>
        <p>
          {pick(
            lang,
            "Chọn cách gửi yêu cầu tới quản trị viên, dùng mã khôi phục 1 lần hoặc khóa hệ thống.",
            "Отправьте заявку администратору, используйте одноразовый код или мастер-ключ системы.",
          )}
        </p>
      </div>

      <div
        className="auth-recovery-tabs"
        role="tablist"
        aria-label={pick(lang, "Cách khôi phục", "Способ восстановления")}
      >
        {recoveryModes.map(([key, viLabel, ruLabel]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            className={mode === key ? "primary" : "secondary"}
            onClick={() => switchMode(key)}
          >
            {pick(lang, viLabel, ruLabel)}
          </button>
        ))}
      </div>

      <form className="auth-login-form" onSubmit={handleSubmit}>
        <fieldset className="account-fields" disabled={busy}>
          <label className="field-label" htmlFor="forgot-username">
            {pick(lang, "Tên đăng nhập", "Логин")}
          </label>
          <input
            id="forgot-username"
            name="forgot-username"
            autoComplete="username"
            placeholder={pick(
              lang,
              "Nhập tên đăng nhập cần khôi phục",
              "Введите логин для восстановления",
            )}
            required
            minLength={3}
            maxLength={40}
            pattern="[A-Za-z0-9_.\-]{3,40}"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          {mode === "request" && (
            <>
              <label className="field-label" htmlFor="forgot-note">
                {pick(
                  lang,
                  "Ghi chú cho quản trị viên (không bắt buộc)",
                  "Комментарий администратору (необязательно)",
                )}
              </label>
              <input
                id="forgot-note"
                name="forgot-note"
                maxLength={160}
                placeholder={pick(
                  lang,
                  "vd: Mình quên mật khẩu tài khoản học",
                  "Напр.: забыл пароль от учебного аккаунта",
                )}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </>
          )}

          {mode === "reset-with-code" && (
            <>
              <label className="field-label" htmlFor="forgot-code">
                {pick(lang, "Mã khôi phục", "Код восстановления")}
              </label>
              <input
                id="forgot-code"
                name="forgot-code"
                autoComplete="off"
                placeholder={pick(
                  lang,
                  "vd: RUSSO-XXXX-XXXX-XXXX",
                  "Напр.: RUSSO-XXXX-XXXX-XXXX",
                )}
                required
                maxLength={64}
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
              />
            </>
          )}

          {mode === "reset-with-master" && (
            <>
              <label className="field-label" htmlFor="forgot-master">
                {pick(
                  lang,
                  "Mật khẩu kết nối MongoDB / Khóa khôi phục",
                  "Пароль MongoDB / Ключ восстановления",
                )}
              </label>
              <PasswordInput
                id="forgot-master"
                name="forgot-master"
                autoComplete="off"
                placeholder={pick(
                  lang,
                  "Nhập mật khẩu DB trong appsettings.local.json",
                  "Введите пароль БД из appsettings.local.json",
                )}
                minLength={1}
                maxLength={1024}
                value={masterKey}
                onChange={(e) => setMasterKey(e.target.value)}
              />
            </>
          )}

          {mode !== "request" && (
            <>
              <label className="field-label" htmlFor="forgot-password">
                {pick(lang, "Mật khẩu mới", "Новый пароль")}
              </label>
              <PasswordInput
                id="forgot-password"
                name="forgot-password"
                autoComplete="new-password"
                placeholder={pick(
                  lang,
                  "Ít nhất 8 ký tự",
                  "Минимум 8 символов",
                )}
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <label className="field-label" htmlFor="forgot-confirm">
                {pick(lang, "Nhập lại mật khẩu mới", "Повторите новый пароль")}
              </label>
              <PasswordInput
                id="forgot-confirm"
                name="forgot-confirm"
                autoComplete="new-password"
                placeholder={pick(
                  lang,
                  "Nhập lại mật khẩu mới",
                  "Повторите новый пароль",
                )}
                minLength={8}
                maxLength={128}
                value={confirm}
                onChange={(e) => {
                  e.target.setCustomValidity("");
                  setConfirm(e.target.value);
                }}
              />
            </>
          )}
        </fieldset>

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {doneMessage && (
          <div className="status-note auth-success-box" role="status">
            {doneMessage}
          </div>
        )}

        <button className="primary full auth-submit-btn" disabled={busy}>
          {busy
            ? pick(lang, "Đang xử lý…", "Обработка…")
            : mode === "request"
              ? pick(lang, "Gửi yêu cầu đặt lại mật khẩu", "Отправить заявку")
              : pick(lang, "Đặt lại mật khẩu mới", "Сохранить новый пароль")}
        </button>
      </form>
    </div>
  );
}

export function AccountForm() {
  const { status, authenticate, busy, error, setError, lang } = useTrainer();
  const setup = !status.accountsConfigured;
  const [fields, setFields] = useState({});
  const [forgot, setForgot] = useState(false);
  // What Masha reacts to: the login field in use and a password on show.
  const [active, setActive] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const mashaMode =
    active === "username"
      ? "watch"
      : revealed
        ? "peek"
        : active === "password"
          ? "hide"
          : "idle";

  function credentials(prefix, label, hint) {
    const username = (
      <input
        id={`${prefix}-username`}
        name={`${prefix}-username`}
        autoComplete={setup ? "off" : "username"}
        placeholder={
          setup
            ? pick(lang, "vd: teacher_ru", "Напр.: teacher_ru")
            : pick(lang, "Nhập tên đăng nhập", "Введите логин")
        }
        required
        minLength={3}
        maxLength={40}
        pattern="[A-Za-z0-9_.\-]{3,40}"
        value={fields[`${prefix}Username`] || ""}
        onFocus={() => setActive("username")}
        onBlur={() => setActive(null)}
        onChange={(e) =>
          setFields({ ...fields, [`${prefix}Username`]: e.target.value })
        }
      />
    );
    return (
      <fieldset className="account-fields" disabled={busy}>
        {label && <legend>{label}</legend>}
        {hint && <p className="auth-fieldset-hint">{hint}</p>}
        <label className="field-label" htmlFor={`${prefix}-username`}>
          {pick(lang, "Tên đăng nhập", "Логин")}
        </label>
        {setup ? (
          username
        ) : (
          <div className="login-masha-seat">
            {username}
            <LoginMasha
              mode={mashaMode}
              field={`${prefix}-${mashaMode === "peek" ? "password" : "username"}`}
            />
          </div>
        )}
        <div className="auth-label-row">
          <label className="field-label" htmlFor={`${prefix}-password`}>
            {pick(lang, "Mật khẩu", "Пароль")}
          </label>
          {!setup && (
            <button
              type="button"
              className="auth-forgot-link"
              onClick={() => {
                setError("");
                setActive(null);
                setRevealed(false);
                setForgot(true);
              }}
            >
              {pick(lang, "Quên mật khẩu?", "Забыли пароль?")}
            </button>
          )}
        </div>
        <PasswordInput
          id={`${prefix}-password`}
          name={`${prefix}-password`}
          autoComplete={setup ? "new-password" : "current-password"}
          placeholder={
            setup
              ? pick(lang, "Ít nhất 8 ký tự", "Минимум 8 символов")
              : pick(lang, "Nhập mật khẩu", "Введите пароль")
          }
          minLength={setup ? 8 : 1}
          maxLength={128}
          value={fields[`${prefix}Password`] || ""}
          onFocus={() => setActive("password")}
          onBlur={() => setActive(null)}
          onReveal={setRevealed}
          onChange={(e) =>
            setFields({ ...fields, [`${prefix}Password`]: e.target.value })
          }
        />
        {setup && (
          <>
            <label className="field-label" htmlFor={`${prefix}-confirm`}>
              {pick(lang, "Nhập lại mật khẩu", "Повторите пароль")}
            </label>
            <PasswordInput
              id={`${prefix}-confirm`}
              name={`${prefix}-confirm`}
              autoComplete="new-password"
              placeholder={pick(lang, "Nhập lại mật khẩu", "Повторите пароль")}
              minLength={8}
              maxLength={128}
              value={fields[`${prefix}Confirm`] || ""}
              onChange={(e) => {
                e.target.setCustomValidity("");
                setFields({ ...fields, [`${prefix}Confirm`]: e.target.value });
              }}
            />
          </>
        )}
      </fieldset>
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (setup) {
      for (const prefix of ["teacher", "student"]) {
        if (fields[`${prefix}Password`] !== fields[`${prefix}Confirm`]) {
          const input = e.currentTarget.elements.namedItem(
            `${prefix}-password`,
          );
          input.setCustomValidity(
            pick(
              lang,
              "Mật khẩu nhập lại chưa khớp.",
              "Повторный пароль не совпадает.",
            ),
          );
          input.reportValidity();
          input.setCustomValidity("");
          return;
        }
      }
    }
    // The fields are disabled meanwhile and lose the focus without a blur.
    setActive(null);
    authenticate(
      setup
        ? Object.fromEntries(
            ["teacher", "student"].map((role) => [
              role,
              {
                username: fields[`${role}Username`],
                password: fields[`${role}Password`],
              },
            ]),
          )
        : {
            username: fields.loginUsername,
            password: fields.loginPassword,
          },
      setup,
    );
  }

  if (setup) {
    return (
      <section className="auth-card auth-setup-card">
        <div className="auth-setup-head">
          <div className="eyebrow">
            {pick(lang, "KHỞI TẠO KHÔNG GIAN RUSSO", "НАСТРОЙКА RUSSO")}
          </div>
          <h1>
            {pick(
              lang,
              "Thiết lập hai tài khoản ban đầu",
              "Создание начальных аккаунтов",
            )}
          </h1>
          <p>
            {pick(
              lang,
              "Tạo tài khoản ra đề (quản lý kho chung) và tài khoản làm bài (luyện tập, lưu lịch sử riêng). Chỉ cần thiết lập một lần.",
              "Создайте аккаунт составителя (управление базой тестов) и аккаунт ученика (практика и личная история). Настройка выполняется один раз.",
            )}
          </p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="account-grid">
            {credentials(
              "teacher",
              pick(lang, "✎ Tài khoản ra đề", "✎ Составитель тестов"),
              pick(
                lang,
                "Tạo đề AI, thêm bộ đề mẫu và quản trị hệ thống.",
                "Генерация тестов ИИ, шаблоны и администрирование.",
              ),
            )}
            {credentials(
              "student",
              pick(lang, "▤ Tài khoản làm bài", "▤ Ученик"),
              pick(
                lang,
                "Làm đề đã lưu, thi thử và theo dõi tiến độ riêng.",
                "Прохождение тестов, экзамен и личная статистика.",
              ),
            )}
          </div>
          <p className="tiny auth-setup-note">
            {pick(
              lang,
              "Tên đăng nhập gồm 3–40 ký tự a–z, số, _, . hoặc -. Mật khẩu tối thiểu 8 ký tự.",
              "Логин: 3–40 латинских букв, цифр, _, . или -. Пароль: не менее 8 символов.",
            )}
          </p>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="primary full spaced" disabled={busy}>
            {busy
              ? pick(lang, "Đang khởi tạo tài khoản…", "Создаём аккаунты…")
              : pick(
                  lang,
                  "Lưu hai tài khoản & đăng nhập người ra đề",
                  "Сохранить и войти как составитель",
                )}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="auth-modal" aria-labelledby="login-heading">
      <div className="auth-showcase">
        <div className="auth-showcase-copy">
          <h2 className="auth-default">
            {pick(
              lang,
              <>
                Học chậm cũng được,
                <br />
                <em>miễn là mỗi ngày.</em>
              </>,
              <>
                Можно не спешить,
                <br />
                <em>главное — каждый день.</em>
              </>,
            )}
          </h2>
          <h2 className="auth-social">
            {pick(
              lang,
              <>
                Học tập hôm nay,
                <br />
                <em>vững bước ngày mai.</em>
              </>,
              <>
                Учёба сегодня —
                <br />
                <em>уверенность завтра.</em>
              </>,
            )}
          </h2>
          <h2 className="auth-christmas">
            {pick(
              lang,
              <>
                Mùa đông ấm áp,
                <br />
                <em>bền bỉ từng câu.</em>
              </>,
              <>
                Тёплый зимний вечер,
                <br />
                <em>шаг за шагом к русскому.</em>
              </>,
            )}
          </h2>
          <h2 className="auth-tet">
            {pick(
              lang,
              <>
                Khai xuân rạng rỡ,
                <br />
                <em>khởi đầu vững vàng.</em>
              </>,
              <>
                Весеннее обновление —
                <br />
                <em>уверенный старт в новом году.</em>
              </>,
            )}
          </h2>
          <h2 className="auth-halloween">
            {pick(
              lang,
              <>
                Đêm hội hóa trang,
                <br />
                <em>hết sợ ngữ pháp.</em>
              </>,
              <>
                Ночь Хэллоуина —
                <br />
                <em>грамматика не страшна.</em>
              </>,
            )}
          </h2>
          <p className="auth-default">
            {pick(
              lang,
              "Một chút tiếng Nga mỗi ngày cùng với những bài tập nhẹ nhàng.",
              "Немного русского языка каждый день с понятными упражнениями.",
            )}
          </p>
          <p className="auth-social">
            {pick(
              lang,
              "Rèn luyện từng bước vững chắc để chinh phục tiếng Nga mỗi ngày.",
              "Системные шаги каждый день для уверенного владения русским.",
            )}
          </p>
          <p className="auth-christmas">
            {pick(
              lang,
              "Thắp sáng mùa Giáng sinh bằng vài phút tiếng Nga thật thư thái.",
              "Проведите уютный рождественский вечер за спокойной практикой.",
            )}
          </p>
          <p className="auth-tet">
            {pick(
              lang,
              "Đón năm mới thêm hứng khởi với những bài tiếng Nga nhẹ nhàng mỗi ngày.",
              "Встречайте новый год с вдохновением и лёгкими ежедневными уроками.",
            )}
          </p>
          <p className="auth-halloween">
            {pick(
              lang,
              "Mỗi tối nhặt vài từ tiếng Nga như nhặt kẹo, nhẹ nhàng mà nhớ lâu.",
              "Собирайте русские слова, как конфеты: понемногу каждый вечер.",
            )}
          </p>
        </div>

        <div className="auth-art">
          <img
            className="auth-illustration auth-default"
            src="/images/login-study-cutout.webp"
            alt={pick(
              lang,
              "Minh họa học tiếng Nga Russo",
              "Иллюстрация учебного пространства Russo",
            )}
            width={1536}
            height={1024}
          />
          <img
            className="auth-illustration auth-social"
            src="/images/login-poster-cutout.png"
            alt={pick(
              lang,
              "Tranh cổ động hai người học tiếng Nga với sách và biểu tượng Moscow",
              "Плакат с двумя учениками, книгами и видами Москвы",
            )}
            width={1536}
            height={1024}
          />
          <img
            className="auth-illustration auth-christmas"
            src="/images/login-christmas-cutout.png"
            alt={pick(
              lang,
              "Minh họa học tiếng Nga chủ đề Giáng sinh mùa đông nước Nga",
              "Зимняя рождественская иллюстрация к изучению русского языка",
            )}
            width={1536}
            height={1024}
          />
          <img
            className="auth-illustration auth-tet"
            src="/images/login-tet-cutout.png"
            alt={pick(
              lang,
              "Minh họa học tiếng Nga chủ đề Tết với hoa mai hoa đào và Moscow",
              "Праздничная иллюстрация Тет с цветами и видами Москвы",
            )}
            width={1536}
            height={1024}
          />
          <img
            className="auth-illustration auth-halloween"
            src="/images/login-halloween-cutout.webp"
            alt={pick(
              lang,
              "Minh họa học tiếng Nga chủ đề Halloween với bí ngô, trăng tròn và Moscow",
              "Иллюстрация к Хэллоуину с тыквами, полной луной и видами Москвы",
            )}
            width={1536}
            height={1024}
            loading="lazy"
          />
        </div>

        <ul
          className="auth-skills"
          aria-label={pick(lang, "4 kỹ năng luyện tập", "4 навыка практики")}
        >
          {skillPills.map((skill) => (
            <li key={skill.key} className={`auth-skill-card is-${skill.key}`}>
              <span className="auth-skill-icon">{skill.icon}</span>
              <span className="auth-skill-title">
                {pick(lang, skill.viLabel, skill.ruLabel)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {forgot ? (
        <ForgotPasswordForm onBack={() => setForgot(false)} />
      ) : (
        <div className="auth-form-pane">
          <div className="auth-form-head">
            <div className="eyebrow">
              {pick(lang, "CỔNG ĐĂNG NHẬP", "ВХОД В СИСТЕМУ")}
            </div>
            <h1 id="login-heading">
              {pick(lang, "Chào mừng trở lại", "С возвращением")}
            </h1>
            <p>
              {pick(
                lang,
                "Đăng nhập để tiếp tục luyện tiếng Nga hoặc quản lý kho đề của bạn.",
                "Войдите, чтобы продолжить практику или управлять базой заданий.",
              )}
            </p>
          </div>

          <form className="auth-login-form has-masha" onSubmit={handleSubmit}>
            {credentials("login")}
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            <button className="primary full auth-submit-btn" disabled={busy}>
              {busy
                ? pick(lang, "Đang đăng nhập…", "Входим…")
                : pick(lang, "Đăng nhập vào không gian học", "Войти на портал")}
            </button>
          </form>

          {status?.google && (
            <div className="auth-google">
              <p className="auth-or">{pick(lang, "hoặc", "или")}</p>
              <GoogleButton href={GOOGLE_LOGIN_PATH}>
                {pick(lang, "Đăng nhập bằng Google", "Войти через Google")}
              </GoogleButton>
              <p className="tiny">
                {pick(
                  lang,
                  "Lần đầu dùng Google, Russo sẽ tạo cho bạn một tài khoản học viên.",
                  "При первом входе через Google мы создадим вам аккаунт ученика.",
                )}
              </p>
            </div>
          )}

          <p className="tiny auth-form-note">
            {pick(
              lang,
              <>
                Phiên làm việc được bảo mật trong 12 giờ. Cần hỗ trợ tài khoản?
                Dùng mục <strong>Quên mật khẩu?</strong> ở trên.
              </>,
              <>
                Сеанс защищён на 12 часов. Нужна помощь с доступом? Нажмите{" "}
                <strong>Забыли пароль?</strong> выше.
              </>,
            )}
          </p>
        </div>
      )}
    </section>
  );
}
