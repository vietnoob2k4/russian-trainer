# Russo — Luyện tiếng Nga

Web tiếng Việt để luyện tiếng Nga A1, A2, B1, B2, C1, C2. Không cần cài thư viện npm.

## Chạy trên máy

Yêu cầu Node.js 22 trở lên.

```bash
npm run build
node --env-file=.env.local scripts/dev.mjs
```

Mở http://localhost:4173. File `.env.local` chỉ chứa cấu hình bí mật, đã được loại khỏi Git. Không đưa file này lên kho mã hoặc chia sẻ cho người khác.

Chạy không có AI: `npm run dev`. Bài mẫu vẫn dùng được.

## Chức năng

- Chọn trình độ A1–C2; 5 hoặc 8 câu mỗi bài.
- Bật/tắt gợi ý trước buổi học, mở từng gợi ý khi cần.
- Bộ bài mẫu có đáp án cố định, không gọi AI.
- AI tạo đề mới theo trình độ và chủ đề; trắc nghiệm, điền từ, đọc hiểu, viết.
- AI chấm câu trả lời mở, chấp nhận cách diễn đạt khác đáp án mẫu và góp ý bằng tiếng Việt.
- Xem lại đáp án, lỗi sai và chỉ lọc câu cần ôn.
- Lịch sử tối đa 50 buổi, lưu điểm tại trình duyệt; không lưu nội dung bài viết.
- Responsive, hỗ trợ bàn phím; khóa API chỉ ở máy chủ.

Các chủ điểm A1–A2 tham khảo ghi chép trong thư mục Drive người dùng cung cấp. Ứng dụng không tự đồng bộ hoặc đọc toàn bộ Drive mỗi lần ra đề. Các mức cao hơn mở rộng chương trình. Không phải bài thi chứng nhận CEFR.

## Cấu hình máy chủ

- `OPENAI_API_KEY`: bắt buộc để dùng AI.
- `OPENAI_MODEL`: mặc định `gpt-4.1-mini`.

Bản trực tuyến chạy Cloudflare Worker trên ChatGPT Sites. Chỉ cấu hình bí mật thông qua kênh bảo mật được hỗ trợ. Không chép khóa vào mã nguồn, frontend hoặc hosting.json. Khóa đã tạo cho project hiện tại có thời hạn 7 ngày theo lựa chọn của người dùng; cần thay trước khi hết hạn nếu muốn tiếp tục dùng AI.

## Kiểm tra và đóng gói

```bash
npm test
npm run validate
```

`npm test` kiểm tra 6 trình độ, quyền gợi ý, giấu đáp án, chấm đúng/sai/bỏ trống, chống sửa đề mã hóa, xử lý lỗi API và chấm câu mở bằng API mô phỏng. Không tiêu tốn API thật.

Mã nguồn UI: `web/`. API: `worker/index.js`. Ngân hàng bài mẫu: `worker/bank.js`. Build tạo một Worker độc lập tại `dist/server/index.js`.

## Quyền riêng tư và giới hạn

Các câu tự luận được gửi tới OpenAI khi nộp bài AI, với `store: false`. Không nhập dữ liệu riêng tư vào bài tập. Đề AI được mã hóa AES-GCM, có hạn 4 giờ; đáp án không được gửi về frontend trước khi nộp. Bài đang làm không lưu qua tải lại trang. Điểm là trung bình các câu trên thang 100; bài viết dùng rubric được mô tả trong lời nhắc máy chủ. AI có thể mắc lỗi.
