# Russo — Luyện tiếng Nga

Web tiếng Việt để luyện tiếng Nga A1–C2, 30/40/50 câu mỗi bài. Backend Node.js kết nối MongoDB Atlas, lưu đề AI và tái sử dụng để giảm số lần gọi AI. Chỉ nút “Tạo đề mới bằng AI” mới gọi AI ra đề.

## Chạy trên máy

Yêu cầu Node.js 22.9 trở lên và npm.

```bash
npm install
npm start
```

Hoặc mở `start-russo.sh`. Truy cập http://localhost:4173. Backend chỉ lắng nghe trên máy cục bộ (`127.0.0.1`). `npm start` tự build và đọc `.env.local` nếu có; không đưa file này lên Git.

Khi mở app, nhập **username và password của tài khoản MongoDB Database Access**, không phải tài khoản đăng nhập website Atlas:

- Cluster: `cluster0.48ebnyh.mongodb.net`.
- Database: `russian_trainer`, được tạo khi ghi dữ liệu đầu tiên.
- Tài khoản cần quyền `readWrite` trên database này để tạo index, đọc và lưu đề.
- Atlas Network Access cần cho phép IP công cộng của máy đang chạy backend.

Backend dùng MongoDB Node.js driver với TLS của URI `mongodb+srv`, chuyển username/password qua tùy chọn `auth` thay vì ghép vào URI. Xem [MongoDB SCRAM authentication](https://www.mongodb.com/docs/drivers/node/current/security/authentication/scram/) và [connection pools](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/connection-pools/).

Mật khẩu không lưu trong localStorage, sessionStorage, cookie hay file cấu hình. Driver giữ thông tin xác thực trong bộ nhớ backend trong thời gian kết nối. Cookie `HttpOnly`, `SameSite=Strict` chỉ chứa mã phiên ngẫu nhiên; phiên hết hạn sau 4 giờ hoặc khi backend khởi động lại. Nút MongoDB ở thanh điều hướng đóng kết nối và cho nhập lại tài khoản. Có thể chọn **Luyện bài mẫu không cần DB**.

## Cấu trúc MongoDB

- `exams`: thông tin đề, ngày tạo, số câu và `questionIds` theo thứ tự; không lưu lặp nội dung câu hỏi.
- `questions`: nội dung đầy đủ và đáp án ở backend. ID được tạo từ mã băm nội dung, không gồm vị trí câu trong đề; nhiều đề dùng chung một câu khi nội dung giống nhau. Thứ tự lựa chọn không tạo ra câu hỏi mới.
- Nội dung câu hỏi là bất biến: sửa nội dung tạo ID mới, đề cũ vẫn trỏ đến phiên bản cũ. Cache chấm tiếp tục dựa trên nội dung.
- Khi kết nối, backend tự chuyển đề cũ sang danh sách ID. Trước khi bỏ trường `questions` nhúng, backend xác nhận đủ câu hỏi đã lưu và sao lưu đề gốc vào `exams_legacy_backup`. ID đề, ngày tạo và số câu được giữ nguyên. Có thể chạy lại sau khi lỗi mà không nhân bản dữ liệu.
- Nếu thiếu một câu hỏi được tham chiếu, backend báo lỗi thay vì mở đề thiếu câu.

## Đề mẫu trong MongoDB

Trong kho đề, nút **Thêm 6 đề mẫu vào kho** lưu 6 đề A1–C2, mỗi đề 50 câu từ ngân hàng có sẵn, kèm nhãn Đề mẫu và ngày tạo. Không gọi AI. Dùng ID cố định nên nhấn lại không nhân bản hoặc ghi đè đề đã lưu. Các đề này luyện và chấm được khi API hết credit.

## Cách tiết kiệm AI

1. Chọn **AI & kho đề**, rồi nhấn **Luyện đề đã lưu**: app hiển thị danh sách đề trong MongoDB với trình độ, chủ đề, số câu và ngày tạo theo giờ Việt Nam. Chọn “Luyện đề này” để mở đúng đề đã chọn với đầy đủ số câu. Danh sách có phân trang 20 đề, mới nhất trước. Backend chỉ đọc đề trong MongoDB, không tự gọi AI ra đề, kể cả khi kho trống.
2. Đề phù hợp được lấy theo trình độ, chủ đề và số câu. Đề 50 câu dùng được cho bài 30 hoặc 40 câu. Câu hỏi và lựa chọn được đảo thứ tự khi mở bài.
3. Nếu chưa có đề phù hợp, app báo để người dùng chủ động nhấn **Tạo đề mới bằng AI**. Nút này mới gọi AI tạo đủ số câu đã chọn và lưu thêm một đề vào collection `exams`, giữ lại các đề trước đó.
4. Mỗi đề tham chiếu các câu hỏi có đáp án, gợi ý và giải thích trong collection `questions`. Đáp án được giữ ở backend và mã hóa trong token, không trả công khai trước khi nộp.
5. Trắc nghiệm chấm cục bộ. Câu điền ngắn trùng đáp án/đáp án thay thế cũng chấm cục bộ. Với câu mở khác, tra collection `grades` theo mã băm của trình độ, câu hỏi, rubric, đáp án và câu trả lời. Kết quả đã có được tái sử dụng, kể cả khi thứ tự câu thay đổi; chỉ gửi câu chưa có kết quả đến AI. Việc chấm câu mở là một luồng riêng, không tạo thêm đề.

Các yêu cầu đồng thời tạo cùng đề trong một tiến trình được gộp để tránh gọi AI trùng. Nếu MongoDB lỗi khi đọc, ứng dụng báo lỗi và không tự chuyển sang gọi AI. Nếu đã tạo xong nhưng ghi đề thất bại, backend giữ đề trong bộ nhớ để thử lưu lại khi người dùng thử lại, trong thời gian tiến trình vẫn chạy.

Không gọi AI ra đề khi dùng kho đề có nghĩa là luyện lại kiến thức đã lưu, không phải mỗi lần đều có câu hoàn toàn mới. Cache có phiên bản trong mã nguồn; tăng phiên bản khi thay đổi nội dung/rubric cần làm mới. Bản này dành cho một backend trên máy cá nhân, không có khóa phân tán giữa nhiều tiến trình.

## Cấu hình AI

Giữ cấu hình hiện tại trong `.env.local`:

- `OPENAI_API_KEY`: dùng khi nhấn nút tạo đề mới hoặc chấm câu mở chưa có kết quả.
- `OPENAI_MODEL`: mặc định `gpt-4.1-mini`.

Đề đã lưu và trắc nghiệm vẫn dùng được khi không có khóa AI. Câu mở chưa có kết quả chấm vẫn cần AI. `store: false` được dùng cho yêu cầu OpenAI. Không đặt khóa API trong frontend hoặc MongoDB.

## Đề ngẫu nhiên và lịch sử làm bài

Nút **Đề ngẫu nhiên** ghép 30/40/50 câu khác nhau từ `questions`, theo trình độ và chủ đề của các đề trong kho. Không gọi AI ra đề, không nhân bản nội dung câu hỏi hay tự lưu thêm đề trong `exams`. Nếu kho thiếu câu phù hợp, ứng dụng báo số câu còn thiếu. Dùng được với cả Thi và Luyện tập.

Khi nộp bài có kết nối MongoDB, backend chấm điểm rồi lưu vào collection `attempts`: đề đã làm với thứ tự câu/lựa chọn thực tế, từng câu trả lời, điểm và nhận xét, thời gian, chế độ và ngày nộp. Điểm được tính ở backend; gửi lại cùng lượt không tạo lịch sử trùng hoặc chấm lại. Đã nộp thì làm lại cần bắt đầu lượt mới.

Mục **Lịch sử làm bài** hiển thị các lượt của tài khoản DB đang đăng nhập, mới nhất trước, phân trang 20 lượt. **Xem lại bài** mở đúng kết quả đã lưu, không gọi AI. Lịch sử vẫn còn sau khi khởi động lại backend hoặc đổi trình duyệt nếu dùng cùng tài khoản DB. Tóm tắt cũ trong localStorage vẫn hiển thị riêng; những bài cũ chỉ có điểm sẽ không có chi tiết để mở lại. Chưa kết nối DB thì chỉ lưu tóm tắt trên thiết bị.

## Thi và luyện tập

Chọn chế độ trước khi bắt đầu, ở màn hình thiết kế buổi luyện hoặc trong kho đề. Cùng một đề dùng được cho cả hai chế độ, không nhân bản câu hỏi trong DB.

- **Luyện tập**: chọn đáp án trắc nghiệm sẽ hiện đúng/sai, đáp án đúng và giải thích ngay. Câu nhập tự do có nút **Kiểm tra câu trả lời**; câu viết có thể cần API AI nếu chưa có kết quả chấm trong cache. Có thể quay lại xem và sửa câu trả lời.
- **Thi**: không hiện kết quả từng câu hoặc gợi ý. Phải trả lời đủ tất cả câu mới được nộp và xem điểm. Backend cũng chặn kiểm tra từng câu và từ chối chấm bài thi còn câu trống. Trước khi nộp có thể quay lại đổi đáp án.

## Chức năng và quyền riêng tư

- Chọn A1–C2; 30, 40 hoặc 50 câu, mặc định 30.
- Bật/tắt gợi ý, xem lại đáp án, giải thích và lọc câu cần ôn.
- Ngân hàng bài mẫu có ít nhất 50 câu riêng biệt mỗi trình độ, không dùng AI hoặc DB.
- Lịch sử đầy đủ lưu trong MongoDB; trình duyệt giữ thêm tóm tắt 50 buổi gần nhất. Tải lại trang làm mất bài chưa nộp.
- MongoDB lưu đề, kết quả chấm và lịch sử. `attempts` lưu nguyên văn câu trả lời để xem lại; `grades` dùng mã băm câu trả lời để tra cache. Không nhập thông tin riêng tư vào bài tập.
- Điểm luyện tập không phải chứng nhận trình độ CEFR. AI có thể tạo/chấm chưa chính xác.

## Kiểm tra

```bash
npm test
npm run validate
```

Tests dùng MongoDB và AI mô phỏng, không gửi yêu cầu đến Atlas hoặc OpenAI thật. Kiểm tra 6 trình độ, 30/40/50 câu, giấu đáp án, chấm điểm, mã hóa token, đăng nhập/ngắt kết nối/hết phiên, chống gửi khác origin, tái sử dụng đề, chỉ tạo mới khi yêu cầu rõ ràng, giữ các đề cũ, không gọi AI khi kho trống, cache chấm theo nội dung, lỗi DB và các yêu cầu đồng thời. Kết nối Atlas thật cần nhập tài khoản trong app.

## Mã nguồn và triển khai

- UI: `web/`.
- API tạo/chấm đề dùng chung: `worker/index.js`.
- Kết nối, lưu và đọc MongoDB: `backend/database.mjs`.
- Phiên đăng nhập và HTTP server Node.js: `backend/server.mjs`.
- Điểm vào server: `scripts/dev.mjs`.

`npm run build` vẫn tạo Worker độc lập trong `dist/server/index.js`. **Chức năng MongoDB chạy qua backend Node.js**, không nằm trong gói Worker độc lập trước đây trên ChatGPT Sites. Bản Worker cũ vẫn dùng được bài mẫu; muốn dùng MongoDB hãy chạy bằng `npm start` hoặc `start-russo.sh`. Task này không triển khai backend ra Internet.
