# Russo — Luyện tiếng Nga

Web tiếng Việt để luyện tiếng Nga A1–C2, 30/40/50 câu mỗi bài. Ứng dụng Next.js App Router kết nối MongoDB Atlas, lưu đề AI và tái sử dụng để giảm số lần gọi AI. Chỉ nút “Tạo đề mới bằng AI” mới gọi AI ra đề.

## Chạy trên máy

Yêu cầu Node.js 20.9 trở lên (khuyến nghị Node.js 22 LTS) và npm.

```bash
npm install
npm start
```

Truy cập http://localhost:4173. `npm start` (và `npm run dev`) tự dừng tiến trình đang chiếm cổng 4173 rồi chạy Next.js ở chế độ phát triển — chỉ cần lưu file frontend là trình duyệt tự cập nhật mà không cần khởi động lại web. Chạy bản production bằng:

```bash
npm run build
npm run start:prod
```

Hoặc chạy `./start-russo.sh --prod` để tự dừng dịch vụ đang chiếm cổng 4173, build rồi chạy production. Script dùng `lsof` và chờ tối đa 5 giây trước khi buộc dừng tiến trình chưa thoát. Next.js tự đọc `.env.local`; không đưa file này lên Git. Server chỉ lắng nghe trên máy cục bộ (`127.0.0.1`).

App tự kết nối MongoDB bằng `appsettings.local.json` ở thư mục gốc dự án, không yêu cầu nhập username/password trên giao diện. File này đã được cấu hình trên máy hiện tại, được bỏ qua bởi Git và chỉ backend đọc. Khi thiết lập ở máy khác, sao chép `appsettings.example.json` thành `appsettings.local.json`, điền `MongoDB.Username` và `MongoDB.Password`, rồi khởi động lại server. Đây là tài khoản MongoDB Database Access, không phải tài khoản Windows hay tài khoản đăng nhập website Atlas.

- Cluster: `cluster0.48ebnyh.mongodb.net`.
- Database: `russian_trainer`, được tạo khi ghi dữ liệu đầu tiên.
- Tài khoản cần quyền `readWrite` trên database này để tạo index, đọc và lưu đề.
- Atlas Network Access cần cho phép IP công cộng của máy đang chạy backend.

Backend dùng MongoDB Node.js driver với TLS của URI `mongodb+srv`, chuyển username/password qua tùy chọn `auth` thay vì ghép vào URI. Xem [MongoDB SCRAM authentication](https://www.mongodb.com/docs/drivers/node/current/security/authentication/scram/) và [connection pools](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/connection-pools/).

Mật khẩu MongoDB được lưu trong file cấu hình riêng theo yêu cầu, không gửi xuống giao diện hoặc lưu trong trình duyệt. Backend dùng một connection pool chung cho cấu hình dự án. Nếu chưa kết nối được, app hiển thị nút thử lại; cần DB để xác thực tài khoản. Sau khi sửa file cấu hình, khởi động lại server để áp dụng. Không commit hoặc chia sẻ file chứa mật khẩu.

## Đăng nhập và phân quyền

Lần đầu mở app sau khi kết nối DB, màn hình **Thiết lập tài khoản** yêu cầu đặt hai tên đăng nhập và mật khẩu riêng:

- **Tài khoản ra đề**: tạo đề mới bằng AI, thêm bộ đề mẫu vào kho và mở đề để thử luyện.
- **Tài khoản làm bài**: chọn đề đã lưu, ghép đề ngẫu nhiên, luyện bài mẫu, thi và xem lịch sử của mình. Không được tạo hoặc thêm đề, kể cả khi gọi trực tiếp API.

Tên đăng nhập gồm 3–40 ký tự a–z, số, `_`, `.` hoặc `-`; mật khẩu cần 8–128 ký tự. Thiết lập xong app đăng nhập tài khoản ra đề. Dùng **Đăng xuất** để chuyển tài khoản. Đây là tài khoản của ứng dụng, độc lập với thông tin MongoDB trong appsettings. Không có mật khẩu mặc định.

Collection `accounts` giữ một bản thiết lập gồm hai tài khoản, tạo nguyên tử để tránh ghi đè khi thiết lập đồng thời. Mật khẩu được băm bằng scrypt với salt riêng; không lưu mật khẩu rõ. `account_sessions` giữ mã băm token và ngày hết hạn, có TTL index. Cookie phiên dùng HttpOnly, SameSite=Strict và Secure khi chạy HTTPS; phiên kéo dài 12 giờ, tồn tại qua lần khởi động server và bị thu hồi khi đăng xuất. API giới hạn số lần đăng nhập và kiểm tra cùng origin. App hiện vẫn chỉ lắng nghe trên localhost.

Kho đề/câu hỏi và cache chấm được dùng chung. Lịch sử, bản ghi âm và token bài làm tách theo ID tài khoản ứng dụng. Lịch sử cũ theo tài khoản MongoDB và tóm tắt localStorage cũ vẫn được giữ nguyên, không tự gán cho một trong hai tài khoản mới.

### Vai trò và quyền

Mỗi tài khoản giữ một hoặc nhiều **vai trò**; mỗi vai trò được cấp một số **quyền**, quyền của các vai trò được cộng dồn. Danh mục quyền nằm ở `src/lib/shared/permissions.js`, chia theo module (ví dụ `EXAM_GENERATE`, `USER_UPDATE`, `BLOG_DELETE`). Vai trò nào có quyền gì là dữ liệu, sửa ở **Quản trị → Vai trò & quyền** và lưu trong tài liệu `accounts`.

- Ba vai trò có sẵn: `admin` (luôn có toàn quyền, không sửa được), `teacher` (tạo đề AI, thêm bộ mẫu, nhắn tin) và `student` (chỉ có quyền nhắn tin). Tài khoản tạo từ phiên bản trước tự được quy về ba vai trò này.
- Server tính quyền lại ở mỗi yêu cầu nên thay đổi có hiệu lực ngay, không cần đăng nhập lại. Menu quản trị chỉ hiện các mục được phép; API vẫn tự kiểm tra và trả 403 khi thiếu quyền.
- Không ai cấp được quyền mà mình không có, hoặc sửa tài khoản/vai trò mạnh hơn mình.
- Nhập sai mật khẩu 5 lần liên tiếp thì tài khoản tạm khóa 15 phút (HTTP 423). Admin gỡ được bằng **Gỡ tạm khóa**; đặt lại mật khẩu cũng gỡ khóa. Phiên đang mở không bị ảnh hưởng.

### Đăng nhập bằng Google

Nút **Đăng nhập bằng Google** chỉ hiện khi có đủ hai biến `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`:

1. Vào [Google Cloud Console](https://console.cloud.google.com/auth/clients), tạo OAuth client loại **Web application**.
2. Ở **Authorized redirect URIs**, thêm `http://127.0.0.1:4173/api/auth/google/callback`, `http://localhost:4173/api/auth/google/callback` và `https://<tên miền>/api/auth/google/callback` nếu app chạy công khai.
3. Ghi Client ID và Client secret vào `.env.local` (trên Render là biến môi trường), rồi khởi động lại server.

- Người chưa có tài khoản được tạo tài khoản **Người làm bài** ở lần đầu, với tên đăng nhập lấy từ phần trước `@` của email. Các tài khoản này cũng tính vào giới hạn 200.
- Tài khoản có sẵn liên kết với Google ở **Thông tin cá nhân → Mở cài đặt bảo mật**. App nhận ra người dùng theo mã tài khoản Google, không theo email, nên trùng email trong hồ sơ không đủ để vào tài khoản của người khác.
- Tài khoản tạo từ Google chưa có mật khẩu; đặt ở cùng chỗ đó. Phải có mật khẩu mới bỏ liên kết được.
- Khóa tài khoản chặn cả đăng nhập bằng Google. Tạm khóa do nhập sai mật khẩu thì không.
- Sau proxy, đặt `PUBLIC_ORIGIN` là địa chỉ công khai của app (Render tự có `RENDER_EXTERNAL_URL`).

Thêm quyền mới: khai báo mã trong `permissions.js`, gắn vào thao tác trong bảng `ROUTES` của `admin.mjs` (hoặc gọi `hasPermissions`), rồi dùng `can("MÃ_QUYỀN")` ở giao diện để ẩn/hiện nút.

## Tin nhắn

Trang `/messages` để nhắn tin riêng, lập nhóm, gọi thoại và gọi video. Trong kết quả hoặc lịch sử bài làm, nút **Hỏi giáo viên về câu này** gửi kèm câu hỏi, câu trả lời và đáp án; server tự lấy nội dung từ bài đã nộp của người gửi.

- Nút tin nhắn ở góc phải màn hình mở khung chat nhỏ trên mọi trang (trừ `/messages`); nút mở rộng dẫn sang trang chat với đúng cuộc trò chuyện đang mở.
- **Tin nhắn**: trả lời, thả cảm xúc, sửa trong 15 phút, thu hồi với mọi người, gỡ ở phía mình, chuyển tiếp, ghim, nhãn dán, vị trí. Trong nhóm có thêm bình chọn, nhắc tên bằng `@tên` và `@all`. Tìm được tin trong một cuộc trò chuyện hoặc trong tất cả, gõ không dấu vẫn ra.
- Cuộc trò chuyện chưa có tin nào hiện Masha; nhấn vào thì gửi ngay «Здравствуйте!».
- **Từng cuộc trò chuyện**: tắt thông báo, ghim lên đầu, lưu trữ, đánh dấu chưa đọc, xóa ở phía mình, chặn; đổi biệt danh, chủ đề, emoji gửi nhanh; đặt tin nhắn tự xóa sau 24 giờ hoặc 7 ngày.
- Nút cài đặt cạnh ô tìm kiếm tắt được trạng thái hoạt động (khi đó cũng không thấy của người khác), âm báo và thông báo trên màn hình. Thông báo chỉ đến khi trang còn mở ở một tab nào đó.
- Chưa có: mã hóa đầu cuối, thông báo khi đã đóng trang, tìm ảnh GIF, xem trước liên kết, tin nhắn chờ và link mời vào nhóm. Tin 24 giờ nằm ở [Cộng đồng](#cộng-đồng).

### Nhóm

- Tạo bằng nút cạnh ô tìm kiếm hoặc từ phần thông tin của một người, tối đa 200 người. Chỉ thêm được người mà mình nhắn tin được.
- Ai trong nhóm cũng thêm được người, đổi tên, ảnh và chủ đề. Chỉ quản trị viên nhóm xóa được người, chỉ định quản trị viên khác và đặt tin nhắn tự xóa. Quản trị viên nhóm khác với vai trò `admin` của hệ thống.
- Quản trị viên cuối cùng rời đi thì một người có `CHAT_ANYONE` trong nhóm thay thế, không có thì người vào sớm nhất. Người cuối cùng rời đi thì nhóm bị xóa cùng tin nhắn và tệp.

### Tệp và cuộc gọi

- Mỗi tin gửi được 10 tệp, mỗi tệp tối đa 25 MB, gồm ảnh, video, tin nhắn thoại (tối đa 10 phút) và tệp khác trừ tệp chương trình. Ảnh được thu nhỏ còn 2560 px và bỏ thông tin nơi chụp ngay trên máy người gửi.
- Tệp nằm trong MongoDB (`chat_files`, `chat_file_chunks`), chỉ người trong cuộc trò chuyện tải được và bị xóa khi không còn tin nào dùng. Tổng dung lượng mặc định là 200 MB vì cụm Atlas miễn phí chỉ có 512 MB cho mọi dữ liệu; đổi bằng `CHAT_STORAGE_MB`.
- Cuộc gọi có tối đa 8 người, chia sẻ được màn hình. Âm thanh và hình ảnh đi thẳng giữa các trình duyệt (WebRTC), server chỉ chuyển tín hiệu để họ tìm thấy nhau. Mỗi người gửi riêng cho từng người khác nên gọi video đông người cần mạng khỏe.
- Trình duyệt chỉ cho dùng micro, camera và vị trí khi trang chạy bằng HTTPS hoặc ở `localhost`.
- Mặc định dùng máy chủ STUN công cộng của Google. Hai người ở sau mạng chặn kết nối trực tiếp (mạng công ty, một số mạng di động) chỉ gọi được cho nhau khi có thêm máy chủ TURN.

| Biến môi trường                    | Ý nghĩa                                                         | Mặc định                       |
| ---------------------------------- | --------------------------------------------------------------- | ------------------------------ |
| `CHAT_STORAGE_MB`                  | Tổng dung lượng tệp trong tin nhắn                              | `200`                          |
| `STUN_URLS`                        | Máy chủ STUN, cách nhau bằng dấu phẩy                           | `stun:stun.l.google.com:19302` |
| `TURN_URLS`                        | Máy chủ TURN, cách nhau bằng dấu phẩy                           | không có                       |
| `TURN_USERNAME`, `TURN_CREDENTIAL` | Tài khoản của máy chủ TURN, trình duyệt của người gọi nhận được | không có                       |

### Quyền, dữ liệu và kết nối

- `CHAT_USE` cho phép nhắn tin; `CHAT_ANYONE` cho phép nhắn bất kỳ ai và được học viên nhắn tới. Một trong hai người phải có `CHAT_ANYONE`, nên mặc định học viên nhắn được với giáo viên và người quản lý nhưng không nhắn được cho nhau. Muốn mở cho học viên, cấp `CHAT_ANYONE` cho vai trò của họ. Nhóm cũng vậy: khi không còn ai có `CHAT_ANYONE`, nhóm chỉ đọc được chứ không nhắn được.
- Chỉ người trong cuộc đọc được tin nhắn qua app, admin cũng không xem được. API nhận ID của người kia hoặc của nhóm mình đang ở chứ không nhận ID hội thoại. Tin nhắn không được mã hóa trong MongoDB: ai có quyền truy cập DB vẫn đọc được.
- Tin mới, trạng thái hoạt động, số tin chưa đọc và tín hiệu cuộc gọi đến qua Socket.IO (`/socket.io`, ưu tiên WebSocket, tự chuyển sang long polling khi bị chặn). Gửi tin và tải lịch sử vẫn qua `/api/chat/*`. Tab đang ẩn vẫn giữ kết nối để báo tin và đổ chuông nhưng không tính là đang hoạt động. Danh sách kết nối và cuộc gọi nằm trong bộ nhớ của một tiến trình; nếu chạy nhiều tiến trình thì cần adapter của Socket.IO (Redis hoặc MongoDB) và chỗ lưu cuộc gọi dùng chung.
- Mỗi tin tối đa 2000 ký tự, mỗi tài khoản gửi tối đa 30 tin/phút. Dữ liệu nằm ở `chat_conversations`, `chat_messages` và `chat_settings`; hội thoại từ phiên bản trước dùng tiếp được, không cần chuyển đổi.
- Giới hạn và câu chữ dùng chung cho server và giao diện nằm ở `src/lib/shared/chat.js`. Màu và ảnh của chat theo chủ đề trang nằm ở các biến `--chat-*` đầu file `src/styles/chat.css`; chủ đề riêng của từng cuộc trò chuyện ở đầu file `src/styles/chat-thread.css`. Mỗi chủ đề trang có bốn ảnh PNG trong `public/images/chat/`: `doll` (cũng là nhãn dán), `hero`, `corner`, `pattern`.

## Cộng đồng

Mục **Cộng đồng** ở trang blog (`/?tab=community`) là mạng xã hội của Russo. Tài khoản nào đăng nhập cũng dùng được; khách chỉ đọc được bài công khai.

- **Bài viết**: chữ, tối đa 10 ảnh hoặc video, nền màu, cảm xúc, gắn thẻ người, `@tên`, `#chủđề`, bình chọn, kèm bài blog. Sửa, xóa, ghim lên trang của mình, tắt bình luận, lưu, ẩn, chia sẻ lại. Nút **Chia sẻ lên Cộng đồng** trong mỗi bài blog mở sẵn khung đăng.
- **Tương tác**: sáu loại cảm xúc, bình luận và trả lời kèm ảnh hoặc nhãn dán, nghe câu tiếng Nga và dịch ngay dưới bài.
- **Tin 24 giờ**: ảnh, video hoặc chữ trên nền màu; người đăng biết ai đã xem.
- **Mọi người**: trang cá nhân có ảnh bìa và lời giới thiệu, kết bạn, theo dõi, gợi ý kết bạn, chặn. Một người chỉ xuất hiện trong danh sách sau khi đã mở Cộng đồng lần đầu và chưa chọn ẩn mình.
- **Nối với tin nhắn**: gửi bài và tin 24 giờ vào cuộc trò chuyện dưới dạng thẻ; trả lời tin 24 giờ thành tin nhắn riêng; đăng bài cho một nhóm chat; mở trang cá nhân từ thông tin cuộc trò chuyện; danh sách chặn dùng chung. Người nhận thẻ chỉ mở được bài nếu bài cho phép họ xem.
- Bài mới, bình luận và cảm xúc đến ngay qua Socket.IO; chuông báo khi có người tương tác, nhắc tên, gắn thẻ hoặc kết bạn.

### Ai xem được gì

- Mỗi bài chọn một trong năm mức: công khai (cả khách), thành viên Russo, bạn bè, một nhóm chat, chỉ mình tôi. Server lọc ở mỗi yêu cầu, kể cả khi tải ảnh.
- Kết bạn **không** mở quyền nhắn tin: học viên vẫn chỉ nhắn được cho nhau khi vai trò của họ có `CHAT_ANYONE`.
- Email, số điện thoại và phần giới thiệu trong hồ sơ không hiện ở Cộng đồng. Bài của tài khoản bị khóa cũng biến mất cho đến khi mở khóa.
- Ai cũng báo cáo được bài và bình luận. Người có `SOCIAL_MODERATE` (mặc định chỉ `admin`) thấy mục **Báo cáo**, mở được nội dung bị báo cáo để bỏ qua hoặc xóa.

### Dữ liệu và giới hạn

- Các collection có tiền tố `social_`: `posts`, `comments`, `stories` (TTL 24 giờ), `people`, `friends`, `reports`, `files`, `file_chunks`.
- Bài tối đa 5000 ký tự, bình luận 2000, video 15 MB; ảnh được thu nhỏ trên máy người đăng. Mỗi phút một tài khoản đăng được 10 bài và 30 bình luận.
- Ảnh và video chiếm tối đa 100 MB trong MongoDB, mỗi người không quá một phần tư; đổi bằng biến môi trường `SOCIAL_STORAGE_MB`.
- Giới hạn và câu chữ dùng chung nằm ở `src/lib/shared/social.js`.
- Chưa có: trang doanh nghiệp, sự kiện, chợ, phát trực tiếp và xếp bài theo thuật toán (bảng tin luôn xếp mới nhất trước).

### Nền động của header và footer

`TopbarScene` vẽ nền theo chủ đề (dãy nhà trôi ngang, chữ, sao, tuyết, cánh hoa hoặc lá rơi) cho header khu làm việc, cho header và footer của blog, và cho cả nền trang đăng nhập. Màu và ảnh từng chủ đề nằm ở `src/styles/season.css`, phần riêng của blog ở `src/styles/blog-scene.css`, của trang đăng nhập ở `src/styles/login-scene.css` (chủ đề nền tối dùng ảnh ban đêm `public/images/topbar/*-night.svg`). Người bật giảm chuyển động trên thiết bị thấy nền đứng yên.

## Thông báo và hòm thư

- Header (khu làm việc và blog) có hai nút khi đã đăng nhập: hòm thư liệt kê các cuộc trò chuyện gần nhất (cần `CHAT_USE`), chuông liệt kê thông báo. Trên điện thoại, header của blog chỉ có chuông; hòm thư ở đó là nút chat nổi.
- Có thông báo khi: có góp ý mới (gửi cho người có `FEEDBACK_VIEW`), góp ý được trả lời hoặc xử lý (gửi cho người góp ý), bài viết chờ duyệt (gửi cho người có `BLOG_MODERATE`), bài được duyệt, bị từ chối hoặc bị ẩn (gửi cho tác giả). Quản trị viên gửi được thông báo chung tới mọi tài khoản đang hoạt động, ngay trong bảng của chuông.
- Học viên được báo khi lớp có bài tập mới.
- Cộng đồng báo khi có người bày tỏ cảm xúc, bình luận, chia sẻ, nhắc tên, gắn thẻ, gửi hoặc nhận lời kết bạn.
- **Nhắc việc**: server quét dữ liệu 5 phút một lần (`src/lib/server/notifications/alerts.mjs`, các mốc là hằng số ở đầu file). Bài chưa nộp được nhắc khi còn 3 ngày, còn 1 ngày và khi quá hạn (quá 7 ngày thì thôi); giáo viên nhận số bài đã nộp khi hết hạn. Người có `BLOG_MODERATE` hoặc `FEEDBACK_MANAGE` được nhắc mỗi ngày một lần khi có bài viết hoặc góp ý chờ quá 3 ngày. Trường `once` của bản ghi giữ cho mỗi mốc chỉ báo một lần; đổi hạn nộp thì nhắc lại từ đầu. Lời nhắc chưa đọc tự biến mất khi việc đã xong.
- Thông báo đến lúc đang mở trang thì hiện popup, tối đa 3 cái, tự đóng sau 8 giây; popup nhắc việc ở lại tới khi bấm **Đã xem**. Đang làm bài thì popup chờ đến khi rời trang làm bài.
- Trang `/notifications` liệt kê toàn bộ thông báo, lọc được mục chưa đọc.
- Dữ liệu nằm ở `notifications`, mỗi người nhận một bản ghi và tự xóa sau 90 ngày. Bản ghi chỉ lưu loại và dữ liệu; câu chữ Việt/Nga nằm ở `src/components/notifications/notification-kinds.js`.
- Thông báo mới đến ngay qua kết nối Socket.IO của phần tin nhắn; tài khoản không có `CHAT_USE` thấy sau tối đa một phút.

### Trang đăng nhập

Một thẻ hai nửa: tranh và khẩu hiệu của chủ đề bên trái, form bên phải; trên điện thoại hai phần xếp dọc. Bố cục và màu nằm ở `src/styles/globals.css`: mỗi chủ đề chỉ đặt lại các biến `--auth-*` của `.auth-page`.

Trên thẻ có đồ trang trí chơi được (`src/components/auth/login-ornament.jsx`, `src/styles/login-ornament.css`), trừ chủ đề Thường:

- **Giáng sinh**: dây đèn, bấm từng bóng để tắt hoặc bật, giật ngôi sao để tắt hoặc bật cả dây.
- **Halloween**: mạng nhện rung khi chạm, con nhện thả tơ xuống rồi leo lên khi bấm.
- **Tết**: cành đào, bấm nụ thì nở, bấm cành hoặc bao lì xì thì rung và rơi cánh hoa.
- **CCCP**: dây cờ đuôi nheo ghép chữ «УЧИТЬСЯ», bấm lá cờ thì lật, bấm vệ tinh Sputnik thì phóng.

Các mảnh nhỏ chỉ nhận chuột và cảm ứng. Mỗi chủ đề có một nút chính dùng được bằng bàn phím, đứng sau form trong thứ tự Tab. Người bật giảm chuyển động vẫn tắt bật được đèn, nụ hoa, cờ và nhện, nhưng không có hoạt ảnh.

## Trợ lý Masha

Búp bê matryoshka ở góc trái màn hình là chatbot tư vấn, có trên mọi trang trừ trang đăng nhập và lúc đang làm bài. Khách đọc blog cũng dùng được.

- Có hai chế độ, đổi bằng nút ở đầu khung: **Hỏi đáp** và **Dịch**.
- **Hỏi đáp** dùng mô hình túi từ (bag-of-words) với trọng số TF-IDF và độ giống cosine, chạy ngay trên server (`src/lib/server/assistant/`), không gọi OpenAI và không lưu câu hỏi. Câu nào không đủ giống thì Masha nói là chưa biết, không đoán.
- Nguồn trả lời: các chủ đề và sổ câu trong `knowledge.mjs`, bài viết đã đăng trên blog (cập nhật sau tối đa 5 phút), khung trình độ CEFR và kết quả làm bài của chính người hỏi.
- Muốn dạy thêm: thêm một chủ đề hoặc thêm câu hỏi mẫu vào `ask` của chủ đề có sẵn trong `knowledge.mjs`, thêm vài cách hỏi vào `tests/assistant.test.mjs` rồi chạy `npm test`.
- Mỗi người hỏi tối đa 40 câu/phút, mỗi câu tối đa 400 ký tự.
- **Dịch** (`translator.mjs`) dịch Nga → Việt và Việt → Nga, tự nhận ra chiều dịch theo bảng chữ cái. Chế độ này gửi đoạn cần dịch tới OpenAI (`OPENAI_API_KEY`, `store: false`) nên có tính phí; không có khóa thì nút **Dịch** bị ẩn. Cần đăng nhập, tối đa 15 lần/phút và 1000 ký tự mỗi lần. 500 bản dịch gần nhất được giữ trong bộ nhớ để không gọi lại, không lưu vào database.
- Ảnh `public/images/chat/*-doll.png` là dải 7 khung hình 240×272 (bình thường, chớp mắt, nói, cười, ba khung suy nghĩ); hoạt ảnh nằm trong `src/styles/assistant.css`.
- Ở trang đăng nhập, Masha đứng sau ô tên đăng nhập và bám tay lên đó: mắt nhìn theo con trỏ khi gõ tên, lấy tay che mắt khi nhập mật khẩu, ti hí qua kẽ tay trái khi chọn **Hiện mật khẩu**. Hình là SVG (`src/components/auth/login-masha.jsx`), mũ của từng chủ đề ở `masha-hats.jsx`, màu áo và hoạt ảnh ở `src/styles/login-masha.css`. Vị trí con trỏ được đo ngay trên trình duyệt; với ô mật khẩu thì chỉ đo khi mật khẩu đang hiện.

## Bàn phím Cyrillic

Sau khi đăng nhập, nút **⌨ РУ** luôn nằm ở góc dưới bên phải. Chọn ô trả lời rồi mở bàn phím để nhập đủ 33 chữ cái tiếng Nga, gồm `ё`, chuyển chữ hoa, thêm dấu cách, xuống dòng hoặc xóa. Chữ được chèn tại con trỏ hoặc thay phần đang chọn, đồng bộ với câu trả lời và tuân thủ giới hạn độ dài của ô. Không nhập vào ô mật khẩu. Bấm lại nút, dấu × hoặc Esc để đóng; giao diện tự thu gọn theo màn hình điện thoại.

## Trang quản trị

Đăng nhập tài khoản ra đề ban đầu rồi chọn **Quản trị** hoặc mở `/admin`. Tài khoản này tự có quyền admin, kể cả khi đã tạo từ phiên bản trước. Tài khoản khác chỉ mở được những mục mà vai trò của họ cho phép.

- **Tổng quan**: số tài khoản, đề đang hiển thị/đã ẩn, câu hỏi dùng chung, bài đã nộp và kết quả chấm được tái sử dụng.
- **Tài khoản**: tạo tài khoản, gán một hoặc nhiều vai trò, khóa/mở khóa, đặt lại mật khẩu. Hỗ trợ tối đa 200 tài khoản. Không tự khóa hoặc đổi vai trò của chính mình; phải giữ ít nhất một admin đang hoạt động. Mỗi lần đổi vai trò, khóa/mở khóa hoặc đổi mật khẩu đều thu hồi phiên cũ. Các cập nhật tài khoản dùng revision để tránh ghi đè khi hai admin thao tác đồng thời.
- **Nhật ký hoạt động** (`/admin/activity`): ai đã làm gì, lúc nào, trên thiết bị và địa chỉ IP nào. Xem [bên dưới](#nhật-ký-hoạt-động).
- **Vai trò & quyền**: tạo, sửa, tắt hoặc xóa vai trò và chọn quyền theo từng module. Chỉ xóa được vai trò không còn tài khoản nào dùng.
- **Đề thi**: tìm theo tên/chủ đề, lọc trình độ/trạng thái, đổi tên, xem toàn bộ câu hỏi và đáp án, ẩn/khôi phục. Đề bị ẩn không còn trong kho của người học và không góp câu vào đề ngẫu nhiên; bài đã nộp vẫn giữ nguyên. Không xóa câu hỏi dùng chung khi ẩn đề.
- **Câu hỏi**: tìm trong nội dung, lọc dạng bài, xem đáp án, giải thích và kịch bản nghe. Đây là mục tra cứu ngân hàng câu hỏi; không sửa trực tiếp nội dung bất biến đang được nhiều đề sử dụng.
- **Bài làm**: xem bài đã nộp của mọi tài khoản, lọc theo người học, mở từng câu trả lời và kết quả chấm. Dữ liệu từ trước khi có tài khoản ứng dụng được ghi nhãn “Dữ liệu cũ”.
- **Hệ thống**: trạng thái DB, việc cấu hình AI, model ra đề và thời hạn phiên. Không trả khóa API, thông tin kết nối hoặc mã băm mật khẩu về giao diện. Trạng thái có khóa AI không đồng nghĩa tài khoản OpenAI còn credit.

Các danh sách đề, câu hỏi và bài làm phân trang 20 mục. Trang quản trị không tự gọi AI. Kho đề/câu hỏi/cache vẫn dùng chung; lịch sử cá nhân tiếp tục chỉ hiện bài của tài khoản đó, ngoài quyền xem toàn bộ của admin. Tài khoản vẫn lưu trong tài liệu `accounts` hiện có; không cần thiết lập lại hai tài khoản ban đầu.

### Khối tìm kiếm thu gọn

Mọi trang danh sách (quản trị, kho đề, lịch sử, bài tập được giao, góp ý, bạn bè, bài viết) dùng chung một kiểu: khối tìm kiếm đóng sẵn khi vào trang, bấm **Tìm kiếm** để mở, **Ẩn tìm kiếm** để thu lại. Thu lại không bỏ điều kiện đang lọc: nút hiện số điều kiện còn áp dụng. Trang mới dùng `AdminSearchToggleButton` và `AdminSearchCard` trong `admin-list-chrome.jsx`, trạng thái lấy từ hook `use-search-panel.js`. Kho đề và lịch sử tìm ở server nên kết quả gồm mọi trang, không phân biệt dấu.

### Nhật ký hoạt động

Mở từ menu **Người dùng & Phân quyền → Nhật ký hoạt động**, hoặc từ một tài khoản: **Thao tác → Nhật ký hoạt động**. Lọc được theo tài khoản, nhóm hoạt động và khoảng ngày, xuất ra CSV (tối đa 5000 dòng mới nhất). Cần quyền `USER_ACTIVITY`; admin có sẵn, vai trò giáo viên không được cấp.

- **Ghi những gì**: đăng nhập (cả lần nhập sai mật khẩu), đăng xuất, đổi mật khẩu và hồ sơ, trang đã mở, làm bài và nộp bài kèm điểm, nhắn tin, gọi điện, góp ý, hoạt động ở cộng đồng, và mọi thao tác thay đổi dữ liệu ở trang quản trị kèm tên đối tượng.
- **Không ghi**: mật khẩu, nội dung tin nhắn, bài đăng, câu hỏi cho Masha và người nhận tin. Khách chưa đăng nhập không được ghi; tên đăng nhập gõ sai không khớp tài khoản nào thì bỏ qua, vì có người gõ nhầm mật khẩu vào ô đó.
- Cùng một việc lặp lại liên tiếp trong 10 phút được cộng dồn vào một dòng (`×12`).
- Lưu trong collection `activity_log`, tự xóa sau 90 ngày bằng TTL index. Ghi nhật ký chạy bên cạnh yêu cầu, nên lỗi khi ghi không làm hỏng thao tác của người dùng.

Server tự nhận ra hoạt động từ yêu cầu API, theo bảng quy tắc trong `activity/activity-log.mjs`. Thêm hoạt động mới: khai báo mã và tên ở `src/lib/shared/activity.js`, rồi gắn vào đường dẫn API trong bảng đó. Thao tác quản trị chỉ cần khai báo mã `mục.thao-tác`.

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

- `OPENAI_API_KEY`: dùng khi nhấn nút tạo đề mới, chấm câu mở chưa có kết quả hoặc dùng chế độ dịch của Masha.
- `OPENAI_MODEL`: mặc định `gpt-4.1-mini`.

Đề đã lưu và trắc nghiệm vẫn dùng được khi không có khóa AI. Câu mở chưa có kết quả chấm vẫn cần AI. `store: false` được dùng cho yêu cầu OpenAI. Không đặt khóa API trong frontend hoặc MongoDB.

## Đề ngẫu nhiên và lịch sử làm bài

Nút **Đề ngẫu nhiên** ghép 30/40/50 câu khác nhau từ `questions`, theo trình độ và chủ đề của các đề trong kho. Không gọi AI ra đề, không nhân bản nội dung câu hỏi hay tự lưu thêm đề trong `exams`. Nếu kho thiếu câu phù hợp, ứng dụng báo số câu còn thiếu. Dùng được với cả Thi và Luyện tập.

Khi nộp bài có kết nối MongoDB, backend chấm điểm rồi lưu vào collection `attempts`: đề đã làm với thứ tự câu/lựa chọn thực tế, từng câu trả lời, điểm và nhận xét, thời gian, chế độ và ngày nộp. Điểm được tính ở backend; gửi lại cùng lượt không tạo lịch sử trùng hoặc chấm lại. Đã nộp thì làm lại cần bắt đầu lượt mới.

Mục **Lịch sử làm bài** hiển thị các lượt của tài khoản ứng dụng đang đăng nhập, mới nhất trước, phân trang 20 lượt. **Xem lại bài** mở đúng kết quả đã lưu, không gọi AI. Lịch sử vẫn còn sau khi khởi động lại backend hoặc đổi trình duyệt khi đăng nhập cùng tài khoản. Trình duyệt lưu thêm tóm tắt theo ID tài khoản, không trộn lịch sử khi chuyển người dùng.

## Thi và luyện tập

Chọn chế độ trước khi bắt đầu, ở màn hình thiết kế buổi luyện hoặc trong kho đề. Cùng một đề dùng được cho cả hai chế độ, không nhân bản câu hỏi trong DB.

- **Luyện tập**: chọn đáp án trắc nghiệm sẽ hiện đúng/sai, đáp án đúng và giải thích ngay. Câu nhập tự do có nút **Kiểm tra câu trả lời**; câu viết có thể cần API AI nếu chưa có kết quả chấm trong cache. Có thể quay lại xem và sửa câu trả lời.
- **Thi**: không hiện kết quả từng câu hoặc gợi ý. Phải trả lời đủ tất cả câu mới được nộp và xem điểm. Backend cũng chặn kiểm tra từng câu và từ chối chấm bài thi còn câu trống. Trước khi nộp có thể quay lại đổi đáp án.

## Chức năng và quyền riêng tư

- Chọn A1–C2; 30, 40 hoặc 50 câu, mặc định 30.
- Bật/tắt gợi ý, xem lại đáp án, giải thích và lọc câu cần ôn.
- Ngân hàng bài mẫu có ít nhất 50 câu riêng biệt mỗi trình độ, không dùng AI hoặc DB.
- Lịch sử đầy đủ lưu trong MongoDB; trình duyệt giữ thêm tóm tắt 50 buổi gần nhất. Bài đang làm được lưu nháp theo tài khoản trong MongoDB và tự khôi phục khi mở lại, cho đến khi đề hết hạn (4 giờ từ lúc bắt đầu).
- MongoDB lưu đề, kết quả chấm và lịch sử. `attempts` lưu nguyên văn câu trả lời để xem lại; `grades` dùng mã băm câu trả lời để tra cache. Không nhập thông tin riêng tư vào bài tập.
- Quản trị viên xem được nhật ký hoạt động của từng tài khoản trong 90 ngày, gồm thiết bị và địa chỉ IP, nhưng không gồm nội dung tin nhắn hay mật khẩu.
- Điểm luyện tập không phải chứng nhận trình độ CEFR. AI có thể tạo/chấm chưa chính xác.

## Kiểm tra

```bash
npm test
npm run validate
```

Tests dùng MongoDB và AI mô phỏng, không gửi yêu cầu đến Atlas hoặc OpenAI thật. Kiểm tra 6 trình độ, 30/40/50 câu, giấu đáp án, chấm điểm, mã hóa token, chống gửi khác origin, tái sử dụng đề, chỉ tạo mới khi yêu cầu rõ ràng, giữ các đề cũ, không gọi AI khi kho trống, cache chấm theo nội dung, lỗi DB và các yêu cầu đồng thời. Tests tài khoản kiểm tra thiết lập nguyên tử, mật khẩu/token được băm, phiên hết hạn/đăng xuất, phân quyền ở API, kho chung và lịch sử riêng. Kết nối Atlas thật đọc cấu hình dự án.

Tests nhóm chat chạy được trên MongoDB thật, trong database tạm tự xóa sau khi xong:

```bash
TEST_MONGODB_URL=mongodb://127.0.0.1:27017 node --test tests/chat-*.test.mjs
```

## Bài tập đa kỹ năng

Màn hình thiết kế có lựa chọn **Toàn diện**, Đọc, Viết & dịch, Nghe, Nói, Ngữ pháp, Nhìn ảnh hoặc Trắc nghiệm cơ bản. Bộ mẫu toàn diện có 50 câu mỗi trình độ; chọn 30/40 câu vẫn giữ đủ các nhóm kỹ năng. Có 12 dạng mới: đọc trắc nghiệm, đọc trả lời ngắn, điền từ, sửa lỗi ngữ pháp, dịch, viết tự luận, nhìn tranh điền từ, nghe trắc nghiệm, chính tả, nói theo tình huống, sắp xếp từ và hoàn thành hội thoại. Hai dạng cũ (`choice`, `short`) vẫn tương thích.

Trong kho đề, **Thêm 6 đề bốn kỹ năng · 300 câu** lưu bộ A1–C2, ảnh minh họa và bản nghe. Các đề dùng ID `skills-v1-A1`…`skills-v1-C2`; bấm lại không nhân bản. Đề cũ vẫn được giữ. Đề chuyên một kỹ năng có thể cần tạo AI mới nếu kho chưa đủ 30–50 câu phù hợp. AI nhận kế hoạch loại câu cụ thể và phải trả đúng đủ số câu; chỉ nút tạo đề mới gọi AI ra đề.

Hai collection mới:

- `assets`: ảnh SVG không có chữ và âm thanh WAV, dùng ID băm nội dung/cấu hình để chia sẻ giữa các câu hỏi. `questions` tham chiếu `imageId`/`audioId`, đồng thời giữ kịch bản nghe ở server. Không đưa kịch bản vào đề công khai trước khi chấm.
- `recordings`: bản ghi nói theo tài khoản ứng dụng, lượt làm và câu hỏi; lưu âm thanh, MIME và bản chép lời nếu có. Bản ghi của tài khoản khác không đọc được. Bài đã nộp không sửa bản ghi. Bản ghi và nguyên văn bản chép lời được lưu để người học xem lại.

Âm thanh được tổng hợp tiếng Nga **trên máy chủ**, tạo một lần khi chuẩn bị đề rồi lưu DB; bấm phát hoặc nghe lại không gọi API. Cần Python3, thư viện hệ thống `libespeak-ng` và dữ liệu giọng `ru` (đã có trên máy hiện tại). Giọng tổng hợp có thể nghe máy móc; đây chưa phải thu âm người bản xứ. `scripts/synthesize.py` dùng thư viện hệ thống, không tải dịch vụ bên ngoài. Nếu đổi engine/tốc độ, đổi phiên bản khóa cache âm thanh. Khi chưa kết nối DB, tài nguyên bài mẫu nằm trong bộ nhớ tiến trình.

Bài nói có ghi âm tối đa 60 giây / 900 KB, nghe lại và tự lưu DB khi có kết nối. Chỉ nút **Chép lời bằng AI** gửi bản ghi đến OpenAI `/v1/audio/transcriptions`; model mặc định `gpt-transcribe`, có thể đổi bằng `OPENAI_TRANSCRIBE_MODEL`. Cùng bản ghi đã có bản chép lời được tái sử dụng. Người học có thể tự nhập/sửa lời nói mà không gọi API. Chấm từ bản chép lời chỉ đánh giá nội dung/ngôn ngữ, **không đo phát âm, trọng âm hoặc độ trôi chảy**.

Trắc nghiệm, sửa ngữ pháp, điền từ, ảnh, chính tả và sắp xếp câu chấm theo đáp án, không gọi AI. Bản dịch/câu mở có thể được AI xem xét và cache. Bài viết/nói trong bộ mẫu mặc định trả rubric và đoạn minh họa, đánh dấu `needsReview` với `score: null`, không tự tính sai là 0. Có thể bấm **Chấm câu này bằng AI** khi luyện hoặc **Nộp và chấm phần tự luận bằng AI** ở cuối bài. Điểm tổng và điểm theo kỹ năng chỉ tính câu đã chấm; giao diện hiển thị rõ số câu còn cần đánh giá. Lỗi quota không tự thay đáp án hay xóa bài đang làm.

## Cấu trúc Next.js

```text
src/
  app/
    layout.jsx                 # Root layout và metadata
    page.jsx                   # Blog học tiếng Nga công khai
    blog/[slug]/page.jsx       # Trang đọc bài viết blog
    login/page.jsx             # Trang đăng nhập Cổng người học (không menu)
    portal/page.jsx            # Cổng người học (thiết kế buổi luyện)
    library/page.jsx           # Kho đề đã lưu
    exam/page.jsx              # Làm bài
    result/page.jsx            # Kết quả trong phiên
    history/page.jsx           # Lịch sử
    history/[id]/page.jsx      # Xem lại bài từ MongoDB
    guide/page.jsx             # Hướng dẫn học
    messages/page.jsx          # Tin nhắn
    admin/page.jsx             # Trang quản trị
    api/**/route.js            # Next.js Route Handlers
  styles/
    globals.css                # CSS dùng chung
    themes.css                 # Giao diện sáng / đỏ vàng
    responsive.css             # Bố cục điện thoại / máy tính bảng cho toàn site
    phone.css                  # Lớp cuối cho điện thoại (dọc ≤767px, ngang cao ≤480px); bảng quản trị thành thẻ nhờ AdminTableFrame
  providers/
    trainer-provider.jsx       # React context & trạng thái phiên học
    chat-provider.jsx          # Danh sách trò chuyện, kết nối trực tiếp & số chưa đọc
    call-provider.jsx          # Cuộc gọi của tab này và cuộc gọi đến
  components/
    layout/                    # Khung ứng dụng và nút đổi giao diện
    ui/                        # Thành phần dùng chung (phân trang, chế độ)
    auth/                      # Kết nối DB và đăng nhập / thiết lập tài khoản
    home/                      # Màn hình thiết kế buổi luyện
    library/                   # Màn hình kho đề đã lưu
    exam/                      # Làm bài, đa phương tiện, ghi âm, bàn phím & kết quả
    history/                   # Danh sách và chi tiết lịch sử làm bài
    chat/                      # Danh sách, khung trò chuyện, bảng thông tin và màn hình gọi
    social/                    # Cộng đồng: bảng tin, bài viết, tin 24 giờ, trang cá nhân
    admin/                     # Giao diện quản trị và các dialog/bảng chi tiết
  lib/
    shared/
      exercise-types.js        # Định nghĩa dạng bài & hồ sơ kỹ năng
      permissions.js           # Danh mục module/quyền và vai trò có sẵn
      activity.js              # Danh mục hoạt động của nhật ký và cách gọi tên
      chat.js                  # Giới hạn và câu chữ của tin nhắn
      social.js                # Giới hạn, đối tượng xem và địa chỉ của Cộng đồng
    client/                    # Hằng số giao diện và hook phân trang
    server/
      backend.mjs              # Backend dùng chung trong tiến trình
      runtime.mjs              # Ranh giới server-only cho các route
      config/app-settings.mjs  # Đọc cấu hình DB riêng ở server
      db/database.mjs          # Repository MongoDB
      http/
        api-handler.mjs        # Kết nối DB tự động và xử lý API
        request-origin.mjs     # Kiểm tra cùng origin
      auth/accounts.mjs        # Tài khoản, băm mật khẩu, phiên & tạm khóa
      auth/roles.mjs           # Vai trò và quyền của tài khoản
      admin/admin.mjs          # Nghiệp vụ và API quản trị
      activity/                # Nhật ký hoạt động: nhận ra từ yêu cầu API và lưu trữ
      assistant/               # Trợ lý Masha: túi từ, kiến thức, trả lời
      chat/                    # Tin nhắn, nhóm, tệp, cuộc gọi: lưu trữ, API và Socket.IO
      social/                  # Cộng đồng: lưu trữ, quyền xem và API
      notifications/           # Thông báo: lưu trữ, API và nơi phát
      ai/openai-client.mjs     # OpenAI Responses và schema
      exam/
        exam-service.mjs       # Các thao tác đề và lịch sử
        exam-tokens.mjs        # Mã hóa token đề
        grading.mjs            # Chấm và tái sử dụng kết quả
      media/
        exercise-media.mjs     # Tạo/cache tài nguyên và chép lời
        illustrations.mjs      # Tranh vector không tiết lộ đáp án
      banks/
        question-bank.mjs      # Ngân hàng trắc nghiệm cũ
        skills-bank.mjs        # Bộ mẫu đa kỹ năng A1–C2
tests/                         # Kiểm thử nghiệp vụ với MongoDB/AI mô phỏng
```

Layout và các page là Server Components; phần tương tác dùng Client Components. Các trang dùng Next Router, không còn thay giao diện bằng `innerHTML`. API dùng chuẩn Request/Response của Route Handlers, Node.js runtime; MongoDB, đáp án và cấu hình AI chỉ được import từ phía server. Các endpoint `/api/...` cũ được giữ tương thích. `server.mjs` chạy Next.js và Socket.IO trên cùng một cổng, nên hãy dùng các lệnh `npm` ở trên: chạy thẳng `next dev` hoặc `next start` sẽ không có tin nhắn trực tiếp.

`backend.mjs` giữ một backend trong mỗi tiến trình để các route dùng chung connection pool DB và khóa mã hóa, kể cả khi tải lại module trong development. Bản này dành cho một tiến trình Node.js lâu dài.

## Triển khai lên Render (Blueprint) & Tự động deploy khi push

Repo đã có sẵn [render.yaml](./render.yaml), [Dockerfile](./Dockerfile) (cài sẵn Node 22, Python3 và `libespeak-ng` cho phần nghe tiếng Nga) và workflow GitHub Actions [.github/workflows/deploy.yml](./.github/workflows/deploy.yml):

1. Trên Render Dashboard, chọn **New +** → **Blueprint** → chọn repo `vietnoob2k4/russian-trainer` (nhánh `main`). Render tự bật `autoDeployTrigger: commit`, nên mỗi lần `git push` lên `main` là tự động build Docker và deploy.
2. Điền các biến môi trường bắt buộc khi Render hỏi:
   - `MONGODB_USERNAME` và `MONGODB_PASSWORD` (thay cho `appsettings.local.json` khi chạy trên Render).
   - `OPENAI_API_KEY` (tùy chọn, dùng khi tạo đề mới hoặc chấm tự luận bằng AI).
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (tùy chọn, để lưu ảnh đại diện).
3. Trong MongoDB Atlas → **Network Access**, cho phép IP từ Render kết nối tới cluster.
4. _(Tùy chọn)_ Nếu bạn muốn Render chỉ deploy sau khi GitHub Actions chạy pass toàn bộ `npm test` và `npm run build`, hãy tắt auto-deploy trực tiếp trên Render Dashboard và thêm secret `RENDER_DEPLOY_HOOK_URL` (lấy trong Render Service → **Settings → Deploy Hook**) vào **GitHub Repo → Settings → Secrets and variables → Actions**.

## Lưu ý vận hành đơn instance

Hiện tại bộ đếm giới hạn tần suất (rate limit), trạng thái hiện diện/phòng gọi Socket.IO, hàng đợi TTS và cache phiên/installation ngắn hạn nằm trong bộ nhớ của tiến trình Node (`numInstances: 1` trong `render.yaml`). Nếu cần mở rộng ngang nhiều instance sau này, cần chuyển rate limit và presence sang Redis và bật `@socket.io/redis-adapter`.
