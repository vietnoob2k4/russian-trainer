import { AuthScreen } from "@/components/auth/auth-screen";

export const metadata = {
  title: "Đăng nhập · Russo",
  description:
    "Đăng nhập hoặc thiết lập tài khoản để bắt đầu luyện tiếng Nga cùng Russo.",
};

export default function LoginPage() {
  return <AuthScreen />;
}
