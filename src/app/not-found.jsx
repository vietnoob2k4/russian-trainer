import Link from "next/link";

export default function NotFound() {
  return (
    <section className="panel empty">
      <h1>Không tìm thấy trang</h1>
      <div className="result-actions">
        <Link className="primary" href="/">
          Về Blog tiếng Nga
        </Link>
        <Link className="secondary" href="/portal">
          Vào Cổng người học
        </Link>
      </div>
    </section>
  );
}
