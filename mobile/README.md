# Russo Mobile (PWA + Capacitor Android)

Russo kết nối trực tiếp tới backend Next.js + Socket.IO + MongoDB + `espeak-ng` đang chạy HTTPS (mặc định `https://russian-trainer.onrender.com`).

## 1. Cài dạng PWA (Android & iOS — dùng ngay)

- **Android (Chrome)**: mở trang Russo → menu `⋮` → **Cài đặt ứng dụng / Thêm vào màn hình chính**.
- **iOS (Safari)**: mở trang Russo → nút **Chia sẻ** → **Thêm vào MH chính**.

Tài nguyên PWA nằm ở:
- `src/app/manifest.js` (tên, màu `#851525`, icon maskable, lối tắt nhanh `/vocab`, `/mistakes`, `/messages`, `/`)
- `public/sw.js` (cache trang ngoại tuyến `public/offline.html`, icon & ảnh tĩnh; **không** cache `/api/` hay `/socket.io`)
- `public/icons/` (PNG `192`, `512`, `maskable-512`, `apple-touch-icon` `180`)

## 2. Build file Android APK (qua GitHub Actions)

Thư mục `mobile/` chứa project **Capacitor 7** đã cấu hình sẵn quyền micro/camera/thông báo (`RECORD_AUDIO`, `CAMERA`, `MODIFY_AUDIO_SETTINGS`, `POST_NOTIFICATIONS`), icon và splash screen Russo.

1. Push code lên nhánh `main` của GitHub.
2. Vào **GitHub Repo → Actions → Build Android APK**.
3. Bấm **Run workflow** (có thể nhập `server_url` khác nếu bạn dùng domain riêng, hoặc đặt biến `CAPACITOR_SERVER_URL` trong **Settings → Secrets and variables → Actions → Variables**).
4. Sau khi build xong, tải artifact **`russo-android-debug`** (`app-debug.apk`) và cài trực tiếp lên điện thoại Android.

## 3. Build trên máy có Android Studio / Java 21

```bash
cd mobile
npm ci
CAPACITOR_SERVER_URL=https://russian-trainer.onrender.com npm run sync
npm run open:android   # mở trong Android Studio để Build APK / AAB ký phát hành
```

## Lưu ý về đăng nhập Google trong Android APK

Google chặn OAuth chạy trực tiếp bên trong WebView mặc định (`disallowed_useragent`). Trong file APK:
- Đăng nhập bằng **tên đăng nhập & mật khẩu** hoạt động bình thường.
- Nếu muốn dùng **Đăng nhập bằng Google** trong APK, cài thêm plugin `@capacitor/browser` để mở luồng OAuth qua Chrome Custom Tab hoặc dùng **PWA** (cài từ Chrome/Safari).

## Build iOS (cần macOS + Xcode)

Trên máy macOS có Xcode:

```bash
cd mobile
npm install @capacitor/ios
npx cap add ios
CAPACITOR_SERVER_URL=https://russian-trainer.onrender.com npx cap sync ios
npx cap open ios
```
