import { pick } from "@/lib/shared/i18n";

/** Plain links to these start the trip to Google; see server/auth/google.mjs. */
export const GOOGLE_LOGIN_PATH = "/api/auth/google";
export const GOOGLE_LINK_PATH = "/api/auth/google?link=1";

const RESULTS = {
  linked: ["Đã liên kết tài khoản Google.", "Аккаунт Google привязан."],
  cancelled: [
    "Bạn đã hủy đăng nhập bằng Google.",
    "Вход через Google отменён.",
  ],
  expired: [
    "Phiên đăng nhập bằng Google đã hết hạn. Hãy thử lại.",
    "Время входа через Google истекло. Попробуйте ещё раз.",
  ],
  busy: [
    "Đã thử quá nhiều lần. Hãy chờ một phút.",
    "Слишком много попыток. Подождите минуту.",
  ],
  disabled: [
    "Tài khoản này đã bị khóa. Hãy liên hệ quản trị viên.",
    "Этот аккаунт заблокирован. Обратитесь к администратору.",
  ],
  full: [
    "Ứng dụng đã đủ số tài khoản. Hãy liên hệ quản trị viên.",
    "Достигнут предел числа аккаунтов. Обратитесь к администратору.",
  ],
  taken: [
    "Tài khoản Google này đã liên kết với một tài khoản Russo khác.",
    "Этот аккаунт Google уже привязан к другому аккаунту Russo.",
  ],
  failed: [
    "Không đăng nhập được bằng Google. Hãy thử lại sau ít phút.",
    "Не удалось войти через Google. Попробуйте чуть позже.",
  ],
};

/** The outcome that the server left in the address, or null. */
export function googleResultInUrl() {
  if (typeof window === "undefined") return null;
  const code = new URLSearchParams(window.location.search).get("google");
  return code && (Object.hasOwn(RESULTS, code) ? code : "failed");
}

export const googleResultText = (code, lang) => pick(lang, ...RESULTS[code]);

export function isNativeCapacitor() {
  if (typeof window === "undefined") return false;
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

/**
 * Opens Google OAuth outside the Android WebView (Chrome Custom Tab via
 * `@capacitor/browser`) when running inside the Capacitor APK, preventing
 * Google's `disallowed_useragent` block.
 */
export async function openGoogleLogin(href) {
  const absoluteUrl = new URL(href, window.location.origin).href;
  const browser = window.Capacitor?.Plugins?.Browser;
  if (browser?.open) {
    await browser.open({ url: absoluteUrl, windowName: "_self" });
    return true;
  }
  window.open(absoluteUrl, "_system");
  return true;
}
