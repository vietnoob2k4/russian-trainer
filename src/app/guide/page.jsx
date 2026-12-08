export const metadata = { title: "Cách học hiệu quả · Russo" };
export default function GuidePage() {
  return (
    <>
      <div className="eyebrow">HỌC THEO NHỊP CỦA BẠN</div>
      <h1>
        Ít hơn, nhưng <em>đều đặn hơn.</em>
      </h1>
      <section className="panel guide">
        <h2>Bắt đầu từ đâu?</h2>
        <p>
          Chọn A1 nếu mới học bảng chữ cái, từ vựng cơ bản và câu đơn. A2 luyện
          biến cách, các thì và giao tiếp quen thuộc. B1–C2 tăng dần độ phức tạp
          của câu, lập luận và sắc thái.
        </p>
        <h2>Hai chế độ làm bài</h2>
        <p>
          Luyện tập: trắc nghiệm hiện đúng/sai và giải thích ngay khi chọn; câu
          nhập tự do có nút kiểm tra. Thi: không hiện đáp án, gợi ý hay điểm
          trong lúc làm; phải trả lời đủ tất cả câu mới nộp để chấm điểm.
        </p>
        <h2>Rèn đủ nghe, nói, đọc, viết</h2>
        <p>
          Chọn Toàn diện để kết hợp đọc hiểu, điền từ, sửa lỗi ngữ pháp, dịch,
          sắp xếp câu, hội thoại, nhìn ảnh, nghe hiểu, chính tả, viết và nói.
          Chọn riêng một kỹ năng nếu muốn tập trung; kho cần đủ câu phù hợp hoặc
          bạn có thể chủ động tạo đề AI mới.
        </p>
        <p>
          Bài nghe có thể phát lại và đổi tốc độ. Kịch bản chỉ hiện trong phần
          giải thích sau khi chấm. Bản nghe là giọng tổng hợp được lưu sẵn,
          không tốn lượt AI khi phát lại.
        </p>
        <p>
          Ở bài nói, bấm ghi âm và cấp quyền micro khi muốn luyện. Mỗi lượt tối
          đa 60 giây; bản ghi tự lưu khi có kết nối DB. Có thể tự nhập lời nói
          hoặc dùng Chép lời bằng AI. Nút này gửi âm thanh đến OpenAI; chấm nội
          dung từ bản chép lời không phải đo phát âm.
        </p>
        <p>
          Câu viết/nói trong bộ mẫu có rubric và đoạn minh họa. Khi chưa chấm
          AI, app ghi rõ chưa có điểm và không tính những câu này là sai. Điểm
          theo kỹ năng cho biết phần nào đã chấm, phần nào cần tự đối chiếu.
          Muốn chấm bằng AI, dùng nút chấm riêng khi luyện hoặc nút nộp kèm chấm
          tự luận ở cuối bài.
        </p>
        <h2>Gợi ý khi cần</h2>
        <p>
          Bật gợi ý trước khi bắt đầu để có nút trợ giúp trong từng câu. Hãy thử
          tự làm trước khi bấm. Mỗi bài có 30, 40 hoặc 50 câu.
        </p>
        <h2>Kho đề và đề ngẫu nhiên</h2>
        <p>
          Chọn một đề đã lưu hoặc ghép đề ngẫu nhiên từ ngân hàng câu hỏi theo
          trình độ và chủ đề. Hai chức năng này không gọi AI ra đề. Khi kho chưa
          đủ câu, ứng dụng báo để bạn chọn đề khác hoặc chủ động tạo mới.
        </p>
        <h2>AI ra đề và chấm thế nào?</h2>
        <p>
          AI chỉ tạo đề khi bạn nhấn “Tạo đề mới bằng AI”, sau đó đề được lưu
          vào MongoDB. Trắc nghiệm được so với đáp án có sẵn; câu viết có thể
          được AI chấm và góp ý bằng tiếng Việt. Kết quả chấm cùng câu hỏi và
          câu trả lời được lưu để tái sử dụng. Điểm được tính trung bình trên
          thang 100; câu bỏ trống nhận 0 điểm.
        </p>
        <p>
          Bài mẫu dùng câu hỏi cố định. Thư mục Drive là tài liệu tham khảo, ứng
          dụng chưa tự đồng bộ tài liệu từ thư mục. Kết quả luyện tập không xác
          nhận trình độ CEFR tổng thể; góp ý AI có thể cần xem xét lại.
        </p>
        <h2>Đọc lại lỗi, rồi thử thêm một lần</h2>
        <p>
          Sau khi nộp, xem câu trả lời, đáp án và giải thích. Tự đặt một câu
          tương tự bằng tiếng Nga rồi luyện lại vào ngày hôm sau.
        </p>
        <h2>Thông tin của bạn</h2>
        <p>
          Khi kết nối MongoDB, lịch sử lưu điểm, thời gian, chế độ làm bài, toàn
          bộ câu trả lời và kết quả từng câu theo tài khoản DB để bạn xem lại.
          Trình duyệt lưu thêm tóm tắt 50 bài gần nhất. Bài đang làm nằm trong
          bộ nhớ trang; tải lại trang sẽ mất bài chưa nộp.
        </p>
        <p>
          Tài khoản DB được cấu hình trong appsettings.local.json của dự án.
          Backend tự kết nối; mật khẩu không gửi xuống giao diện hay lưu trong
          trình duyệt. Câu tự luận chưa có kết quả chấm phù hợp sẽ được gửi tới
          OpenAI. Không cần nhập thông tin cá nhân vào bài viết.
        </p>
      </section>
    </>
  );
}
