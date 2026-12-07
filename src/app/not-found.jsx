import Link from "next/link";
export default function NotFound() {
  return (
    <section className="panel empty">
      <h1>Không tìm thấy trang</h1>
      <Link href="/">Về trang luyện tập</Link>
    </section>
  );
}
