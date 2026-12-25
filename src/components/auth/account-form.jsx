"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import { GOOGLE_LOGIN_PATH } from "@/lib/client/google-login";
import { useRussoTheme } from "@/lib/client/theme";
import { SeasonFall } from "@/components/ui/season-art";
import { GoogleButton } from "./google-button";
import { LoginMasha } from "./login-masha";
import { LoginOrnament } from "./login-ornament";

const recoveryModes = [
  ["request", "Gửi yêu cầu", "Заявка"],
  ["reset-with-code", "Mã khôi phục", "Код сброса"],
  ["reset-with-master", "Khóa hệ thống", "Мастер-ключ"],
];

/** The person or the padlock at the start of a login field. */
function FieldIcon({ children }) {
  return (
    <svg
      className="auth-field-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/**
 * A password with an eye button that shows it. With `shown` set, a control
 * elsewhere in the form does that and there is no button; `icon` stands at the
 * start of the field.
 */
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
  shown,
  icon,
  placeholder,
}) {
  const { lang } = useTrainer();
  const [revealed, setRevealed] = useState(false);
  const visible = shown ?? revealed;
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
      {icon}
      {shown === undefined && (
        <button
          type="button"
          className="auth-eye-btn"
          aria-label={
            visible
              ? pick(lang, "Ẩn mật khẩu", "Скрыть пароль")
              : pick(lang, "Hiện mật khẩu", "Показать пароль")
          }
          aria-pressed={visible}
          onClick={() => setRevealed(!visible)}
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
      )}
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

        <button className="primary auth-submit-btn" disabled={busy}>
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
  const theme = useRussoTheme();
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
    // The login fields are named by their icon and placeholder.
    const labelClass = setup ? "field-label" : "sr-only";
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
        <label className={labelClass} htmlFor={`${prefix}-username`}>
          {pick(lang, "Tên đăng nhập", "Логин")}
        </label>
        {setup ? (
          username
        ) : (
          <div className="login-masha-seat">
            {username}
            <FieldIcon>
              <circle cx="12" cy="8" r="4" />
              <path d="M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6" />
            </FieldIcon>
            <LoginMasha
              mode={mashaMode}
              field={`${prefix}-${mashaMode === "peek" ? "password" : "username"}`}
            />
          </div>
        )}
        <label className={labelClass} htmlFor={`${prefix}-password`}>
          {pick(lang, "Mật khẩu", "Пароль")}
        </label>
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
          shown={setup ? undefined : revealed}
          icon={
            !setup && (
              <FieldIcon>
                <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
                <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2" />
              </FieldIcon>
            )
          }
          onChange={(e) =>
            setFields({ ...fields, [`${prefix}Password`]: e.target.value })
          }
        />
        {!setup && (
          <div className="auth-options">
            <label>
              <input
                type="checkbox"
                checked={revealed}
                onChange={(e) => setRevealed(e.target.checked)}
              />
              {pick(lang, "Hiện mật khẩu", "Показать пароль")}
            </label>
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
          </div>
        )}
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
    <div className="auth-frame">
      <section className="auth-modal" aria-labelledby="login-heading">
        <div className="auth-showcase">
          <div className="auth-showcase-fall" aria-hidden="true">
            <SeasonFall theme={theme} />
          </div>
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
            <h2 className="auth-new-year">
              {pick(
                lang,
                <>
                  Chào năm mới rực rỡ,
                  <br />
                  <em>tiếng Nga tiến xa hơn.</em>
                </>,
                <>
                  С Новым годом —
                  <br />
                  <em>к новым высотам!</em>
                </>,
              )}
            </h2>
            <h2 className="auth-mid-autumn">
              {pick(
                lang,
                <>
                  Đêm trăng đoàn viên,
                  <br />
                  <em>sáng đèn cùng tiếng Nga.</em>
                </>,
                <>
                  Полная осенняя луна —
                  <br />
                  <em>светлый вечер учёбы.</em>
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
            <p className="auth-new-year">
              {pick(
                lang,
                "Mở đầu năm dương lịch mới bằng mục tiêu học tập rõ ràng và hứng khởi.",
                "Начните новый календарный год с ярких целей и лёгкой практики.",
              )}
            </p>
            <p className="auth-mid-autumn">
              {pick(
                lang,
                "Thưởng trà, ngắm trăng rằm và ôn nhẹ vài từ tiếng Nga thật bình yên.",
                "Любуйтесь полной луной и повторяйте русские слова с удовольствием.",
              )}
            </p>
          </div>

          {/* Render only the active theme's hero illustration with high priority. */}
          <div className="auth-art">
            {theme === "red-gold" ? (
              <img
                className="auth-illustration auth-social"
                src="/images/login-poster-cutout.webp"
                alt={pick(
                  lang,
                  "Tranh cổ động hai người học tiếng Nga với sách và biểu tượng Moscow",
                  "Плакат с двумя учениками, книгами и видами Москвы",
                )}
                width={1536}
                height={1024}
                fetchPriority="high"
              />
            ) : theme === "christmas" ? (
              <img
                className="auth-illustration auth-christmas"
                src="/images/login-christmas-cutout.webp"
                alt={pick(
                  lang,
                  "Minh họa học tiếng Nga chủ đề Giáng sinh mùa đông nước Nga",
                  "Зимняя рождественская иллюстрация к изучению русского языка",
                )}
                width={1536}
                height={1024}
                fetchPriority="high"
              />
            ) : theme === "tet" ? (
              <img
                className="auth-illustration auth-tet"
                src="/images/login-tet-cutout.webp"
                alt={pick(
                  lang,
                  "Minh họa học tiếng Nga chủ đề Tết với hoa mai hoa đào và Moscow",
                  "Праздничная иллюстрация Тет с цветами и видами Москвы",
                )}
                width={1536}
                height={1024}
                fetchPriority="high"
              />
            ) : theme === "halloween" ? (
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
                fetchPriority="high"
              />
            ) : theme === "new-year" ? (
              <img
                className="auth-illustration auth-new-year"
                src="/images/login-new-year-cutout.webp"
                alt={pick(
                  lang,
                  "Minh họa học tiếng Nga chủ đề Năm mới dương lịch với pháo hoa và tháp đồng hồ",
                  "Новогодняя иллюстрация с салютом и Спасской башней",
                )}
                width={1536}
                height={1024}
                fetchPriority="high"
              />
            ) : theme === "mid-autumn" ? (
              <img
                className="auth-illustration auth-mid-autumn"
                src="/images/login-mid-autumn-cutout.webp"
                alt={pick(
                  lang,
                  "Minh họa học tiếng Nga chủ đề Tết Trung thu với trăng rằm, đèn ông sao và thỏ ngọc",
                  "Иллюстрация к Празднику середины осени с луной и фонариками",
                )}
                width={1536}
                height={1024}
                fetchPriority="high"
              />
            ) : (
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
                fetchPriority="high"
              />
            )}
          </div>
        </div>

        {forgot ? (
          <ForgotPasswordForm onBack={() => setForgot(false)} />
        ) : (
          <div className="auth-form-pane">
            <div className="auth-form-head">
              <h1 id="login-heading">
                {pick(lang, "Cổng đăng nhập", "Вход в систему")}
              </h1>
            </div>

            <form className="auth-login-form has-masha" onSubmit={handleSubmit}>
              {credentials("login")}
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              <button className="primary auth-submit-btn" disabled={busy}>
                {busy
                  ? pick(lang, "Đang đăng nhập…", "Входим…")
                  : pick(lang, "Đăng nhập", "Войти")}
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

            <p className="auth-form-note">
              {pick(
                lang,
                "Phiên làm việc được bảo mật trong 12 giờ.",
                "Сеанс защищён на 12 часов.",
              )}
            </p>
          </div>
        )}
      </section>
      <LoginOrnament key={theme} theme={theme} lang={lang} />
    </div>
  );
}
