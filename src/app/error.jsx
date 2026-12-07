"use client";
export default function ErrorPage({ reset }) {
  return (
    <section className="panel empty">
      <h2>Không tải được trang</h2>
      <p>
        Hãy thử mở lại trang. Nếu đang làm bài, câu trả lời vẫn được giữ trong
        phiên hiện tại.
      </p>
      <button className="primary" onClick={reset}>
        Thử lại
      </button>
    </section>
  );
}
