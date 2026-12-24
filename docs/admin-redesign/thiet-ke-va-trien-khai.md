# Thiết kế và kế hoạch triển khai giao diện Admin

Phiên bản 1 — 24/12/2026

## 1. Mục tiêu và phạm vi

Tạo khu quản trị riêng của Russo với đúng ba mục điều hướng chính: **Thống kê**, **Người dùng**, **Duyệt bài viết**. Admin đăng nhập để vận hành nền tảng, không có chức năng học, luyện tập, làm bài hay theo dõi tiến độ cá nhân. Thống kê là dữ liệu tổng hợp của nền tảng.

Gói bàn giao này gồm ảnh thiết kế và đặc tả triển khai, chưa sửa mã nguồn chạy ứng dụng. Ảnh thể hiện màn hình tổng quan; hai màn hình danh sách và màn hình chi tiết được đặc tả bên dưới. Các giá trị, tên người, email và phần trăm trong ảnh chỉ minh họa, không lấy từ dữ liệu người dùng.

## 2. Hiện trạng đã kiểm tra

| Vị trí trong repository | Hiện trạng | Hướng thay đổi |
| --- | --- | --- |
| `src/components/layout/app-shell.jsx` | Dùng chung sidebar học tập, thêm liên kết Quản trị khi có quyền | Chọn shell riêng cho tài khoản admin, chuyển trang đầu về `/admin` |
| `src/components/admin/admin-screen.jsx` | Màn hình quản trị nhiều tab và nhiều nghiệp vụ | Tách ba màn hình, giữ component điều phối gọn |
| `src/components/admin/admin-rows.jsx` | Có hàng quản lý người dùng và bài viết | Tái sử dụng logic phù hợp, chuyển trình bày sang bảng và ngăn chi tiết |
| `src/lib/shared/permissions.js` | Admin hiện được mô tả là nắm mọi quyền; nhiều module ngoài phạm vi | Thiết kế bộ quyền admin giới hạn, rà soát cả nơi phân giải quyền |
| `src/lib/server/auth/accounts.mjs` | Có nghiệp vụ tài khoản, vai trò, khóa và khôi phục | Giữ kiểm tra quyền phía server, xử lý chính sách admin mới |
| `src/lib/server/admin/admin.mjs` | Có overview, users, blog và các nghiệp vụ khác | Bổ sung thống kê cần thiết, thao tác duyệt; giới hạn quyền admin |
| `src/lib/server/blog/blog-store.mjs` | Bài viết chủ yếu có `published` để ẩn/hiện | Bổ sung trạng thái biên tập và chuyển trạng thái có kiểm soát |
| `src/lib/server/http/api-handler.mjs` | Phân phối API, gồm API học tập và quản trị | Chặn admin gọi các thao tác học tập ở server |

Overview hiện đếm đề, câu hỏi, bài làm, tài nguyên, bài blog và góp ý; chưa đủ các chỉ số trong ảnh. Blog hiện có `published/hidden`; **ẩn bài không đồng nghĩa với chờ duyệt**. Không được giả lập số liệu hoặc coi mọi bài đang ẩn là bài chờ duyệt.

Repository có thay đổi đang làm dở từ trước; khi triển khai cần giữ các thay đổi đó và tích hợp có chọn lọc. Đã đọc hướng dẫn layout/page tại `node_modules/next/dist/docs/app/getting-started/layouts-and-pages.md`; tiếp tục đọc hướng dẫn Next.js cài trong dự án tương ứng với từng phần trước khi sửa mã.

## 3. Cấu trúc điều hướng và đăng nhập

| Đường dẫn đề xuất | Màn hình | Chức năng |
| --- | --- | --- |
| `/admin` | Thống kê | Chỉ số tổng hợp, biểu đồ, người dùng mới, bài chờ duyệt |
| `/admin/users` | Người dùng | Tìm, lọc, xem và quản lý tài khoản |
| `/admin/posts` | Duyệt bài viết | Danh sách bài theo trạng thái |
| `/admin/posts/[slug]` | Chi tiết duyệt | Xem nội dung đầy đủ, duyệt hoặc từ chối |

Sau đăng nhập hoặc khôi phục phiên, tài khoản mang role `admin` vào `/admin`. Nếu có nhiều role và chứa `admin`, ưu tiên không gian quản trị, không tự động bật chức năng học. Brand dẫn về `/admin`. Không có nút “Bắt đầu học”, kho đề, lịch sử cá nhân hoặc liên kết sang màn hình luyện tập trong shell admin.

Truy cập URL học trực tiếp từ giao diện sẽ chuyển admin về `/admin`; API tạo đề, bắt đầu bài, nộp bài, chấm bài và tiến độ cá nhân phải kiểm tra phía server và trả `403` cho admin. Quy tắc này không ảnh hưởng việc người dùng khác tiếp tục học. Các API hồ sơ, phiên đăng nhập và đổi mật khẩu vẫn dùng được.

## 4. Hệ thống thị giác

- Giữ wordmark `russo.` và đỏ gạch của sản phẩm hiện tại.
- Màu chính `#c44638`, hover `#a73529`, nền trang `#f6f7fa`, thẻ trắng, chữ `#222b36`, chữ phụ `#6c7380`, đường viền `#e4e7ec`.
- Thành công dùng xanh `#287862`; chờ duyệt dùng vàng hổ phách; lỗi dùng đỏ kèm chữ và icon, không chỉ dựa vào màu.
- Sidebar desktop rộng khoảng 235–240px; thanh trên 64–72px; vùng nội dung padding 28–32px. Khoảng cách theo bước 4/8px, giữa thẻ 20–24px.
- Bo góc thẻ 12px, input/nút 8px, viền mảnh, bóng nhẹ. Hạn chế trang trí để bảng và số liệu dễ đọc.
- Dùng font sans-serif hỗ trợ dấu tiếng Việt và ký tự Cyrillic, ưu tiên hệ font hiện có. Tiêu đề trang 28–32px, số KPI 30–36px, nội dung 14–16px, chú thích 12–13px. Serif chỉ cho thương hiệu.
- Icon nét mảnh đồng nhất, cỡ 18–20px. Avatar có chữ viết tắt khi không có ảnh.

## 5. Màn hình Thống kê

Đầu trang: breadcrumb, ngôn ngữ hiện tại, thông tin tài khoản; tiêu đề “Tổng quan quản trị”, mô tả ngắn, bộ chọn thời gian và nút “Xuất báo cáo”. Icon thông báo trong ảnh là đề xuất mở rộng; chỉ hiển thị khi có nguồn thông báo thật.

### KPI và định nghĩa

| Chỉ số | Định nghĩa triển khai |
| --- | --- |
| Tổng người dùng | Tài khoản hiện có tại thời điểm cuối khoảng chọn, không tính bản ghi đã xóa; bao gồm tài khoản bị khóa |
| Đang hoạt động | Tài khoản không bị khóa có ít nhất một hoạt động xác thực trong 30 ngày tính đến cuối khoảng chọn; cần trường `lastActiveAt` |
| Bài viết chờ duyệt | Số bài có trạng thái hiện tại `pending`; không bị giới hạn theo ngày gửi mặc định |
| Bài đã xuất bản | Số bài hiện có trạng thái `published`; phụ chú cho biết số được duyệt trong khoảng chọn |

Nhãn thời gian phải nói rõ KPI nào là ảnh chụp hiện tại, KPI nào theo khoảng chọn. Nếu chưa có lịch sử để tính số tại mốc quá khứ, chỉ cho chọn khoảng để xem biểu đồ và ghi KPI là “Hiện tại”; không suy diễn từ dữ liệu thiếu.

Biểu đồ tăng trưởng dùng số tài khoản đăng ký mới theo ngày, tổng hợp bằng MongoDB theo timezone `Asia/Ho_Chi_Minh`. So sánh với khoảng trước có cùng độ dài; khi mẫu so sánh bằng 0, hiển thị “Chưa có kỳ so sánh”. Ngày không có đăng ký là 0. Ngày thiếu nguồn dữ liệu phải hiển thị thiếu dữ liệu.

Biểu đồ trạng thái bài viết dùng số lượng thật theo `draft`, `pending`, `published`, `rejected`, `hidden`. Ảnh chỉ minh họa hai nhóm có dữ liệu, 168 đã xuất bản và 12 chờ duyệt; khi triển khai phải thêm các nhóm còn lại nếu có, tổng và chú giải khớp nhau.

Hai thẻ phía dưới:

- Người dùng mới: tối đa 5 bản ghi, avatar, tên hiển thị/username, vai trò, trạng thái, ngày tạo; “Xem tất cả” mở `/admin/users`.
- Bài chờ duyệt: tối đa 3–5 bản ghi, tiêu đề, tác giả, thời điểm gửi; “Xem bài” mở chi tiết. “Duyệt bài” mở xác nhận và liên kết xem nội dung; “Từ chối” mở hộp thoại nhập lý do bắt buộc.

Ảnh có tên đầy đủ/email để mô tả bố cục. Model hiện có username; chỉ hiển thị tên/email khi thật sự có trường tương ứng. Không sinh dữ liệu thay thế làm người dùng hiểu là thật.

Xuất báo cáo: CSV UTF-8 có BOM để đọc tiếng Việt, ghi rõ thời gian và timezone, nội dung khớp bộ lọc. Vô hiệu hóa xuất trong lúc đang tải; escape trường đúng CSV và xử lý ô có thể bị spreadsheet hiểu thành công thức. Chỉ xuất các trường cần thiết, không xuất mật khẩu, mã khôi phục hoặc token.

## 6. Màn hình Người dùng

Đầu trang “Quản lý người dùng”, tổng tài khoản, nút “Thêm người dùng”. Thanh lọc: tìm username/tên/email nếu có, vai trò, trạng thái; nút xóa bộ lọc. Phân trang phía server, mặc định 20 dòng, trả tổng bản ghi và thứ tự ổn định.

Bảng gồm người dùng, vai trò, trạng thái, ngày tham gia và menu thao tác. Trạng thái tách rõ hoạt động, bị khóa quản trị và khóa đăng nhập tạm thời nếu hệ thống hỗ trợ. Không đồng nhất “không hoạt động 30 ngày” với “bị khóa”.

Chọn một dòng mở ngăn chi tiết hoặc dialog, có thông tin cơ bản, quyền/vai trò được phép gán và lịch sử quản trị. Thao tác: tạo tài khoản, đổi vai trò, khóa/mở khóa, đặt lại mật khẩu hoặc cấp mã khôi phục theo nghiệp vụ hiện có. Không thêm xóa người dùng vĩnh viễn trong phiên bản này.

Khóa hoặc đổi vai trò cần xác nhận rõ tài khoản bị tác động. Không cho tự khóa bản thân hoặc làm mất admin cuối cùng. Khi khóa tài khoản, vô hiệu hóa quyền truy cập bằng kiểm tra phiên hiện tại phía server. Mã khôi phục chỉ hiển thị cho người có quyền, không đưa vào log hoặc danh sách.

Quản lý vai trò trong phạm vi gán vai trò sẵn có cho tài khoản. Không đưa màn hình tạo bộ quyền tùy ý vào ba chức năng admin này. Hiển thị lỗi cạnh trường, ngăn gửi hai lần, giữ nội dung form khi lỗi.

## 7. Màn hình Duyệt bài viết

Tiêu đề “Duyệt bài viết”, tab trạng thái: Chờ duyệt (mặc định), Đã xuất bản, Từ chối, Bản nháp, Đã ẩn, Tất cả. Mỗi tab có số lượng theo quyền. Bộ lọc gồm từ khóa, tác giả, chuyên mục, ngày gửi; phân trang phía server.

Bảng gồm tiêu đề, tác giả, chuyên mục, ngôn ngữ, ngày gửi, trạng thái và “Xem xét”. Phiên bản đầu duyệt từng bài để giảm nhầm lẫn; chưa thêm duyệt hàng loạt.

Trang chi tiết chia nội dung chính và thẻ thông tin bên cạnh. Nội dung Việt/Nga có tab tương ứng, hiển thị đầy đủ tiêu đề, nội dung, ảnh và metadata; xử lý HTML an toàn, không render nội dung không tin cậy trực tiếp. Thẻ thông tin ghi tác giả, ngày gửi, lần cập nhật, phiên bản và lịch sử xét duyệt.

Nút chính “Duyệt và xuất bản”; nút phụ “Từ chối”. Dialog từ chối bắt buộc nhập lý do 10–1.000 ký tự; xác nhận xong hiển thị trạng thái mới và thông báo thành công. Bài đã xuất bản có thể ẩn với lý do; không dùng xóa vĩnh viễn thay cho từ chối. Admin không có nút viết bài, tạo bài AI hoặc tạo bài mẫu trong không gian này.

### Vòng đời bài viết đề xuất

| Trạng thái nguồn | Thao tác | Trạng thái đích | Điều kiện |
| --- | --- | --- | --- |
| `draft` | Tác giả gửi duyệt | `pending` | Nội dung hợp lệ, lưu snapshot/phiên bản |
| `pending` | Admin duyệt | `published` | Phiên bản trùng phiên bản đã xem |
| `pending` | Admin từ chối | `rejected` | Có lý do, lưu người duyệt và thời gian |
| `rejected` | Tác giả sửa | `draft` | Giữ lịch sử từ chối |
| `published` | Admin ẩn | `hidden` | Có lý do |
| `hidden` | Yêu cầu xuất bản lại | `pending` | Duyệt lại trước khi công khai |

Tác giả sửa bài đã xuất bản phải tạo revision nháp, bản công khai trước đó giữ nguyên cho đến khi revision mới được duyệt. Duyệt revision là cập nhật nguyên tử bản công khai và lịch sử. Phần gửi bài/tác giả là dependency cần nối vào luồng hiện có, không nằm trong ba màn hình admin.

## 8. Quyền và kiểm soát truy cập

Thay quy tắc “admin có tất cả quyền” bằng danh sách rõ ràng. Bộ quyền đề xuất: `OVERVIEW_VIEW`, `USER_VIEW`, `USER_CREATE`, `USER_UPDATE`, `USER_PASSWORD`, `BLOG_VIEW` và quyền mới `BLOG_MODERATE`. Danh sách vai trò phục vụ bộ chọn cần endpoint chỉ trả vai trò có thể gán; không cấp `ROLE_MANAGE` chỉ để điền select.

`BLOG_MODERATE` chỉ cho phép các chuyển trạng thái hợp lệ ở trên, không bao gồm tạo bài hoặc sửa nội dung. Tách khỏi `BLOG_UPDATE` hiện có để admin không mặc nhiên có quyền biên tập ngoài phạm vi. Mỗi lần lưu phải xác minh lại quyền hiện tại ở server.

Rà soát mọi nhánh `isAdmin` và `covers()` cùng cách phân giải quyền trong account store: bỏ cơ chế vượt quyền ngoài phạm vi, giữ bảo vệ tài khoản và admin cuối cùng. Việc gán role admin chỉ diễn ra trong thao tác được kiểm soát; không cho payload tùy ý bổ sung quyền.

Giao diện chỉ có ba mục là yêu cầu trình bày; bảo vệ API là yêu cầu riêng bắt buộc. Admin không được truy cập các thao tác học tập ngay cả khi gọi API trực tiếp. Tài khoản teacher/student và các role tùy chỉnh đang dùng phải được kiểm tra hồi quy để giữ đúng chức năng được cấp.

## 9. Dữ liệu và API đề xuất

Giữ quy ước hiện tại: API `/api/admin/[section]` dùng **POST** với `action`, không tự đổi toàn bộ sang REST trong đợt này.

| API | Hành động | Yêu cầu |
| --- | --- | --- |
| `/api/admin/overview` | `list` | Thêm `from`, `to`, timezone đã whitelist; trả KPI, mốc tính, chuỗi theo ngày, số bài theo trạng thái |
| `/api/admin/users` | `list` | Tìm kiếm, role, status, offset, limit; chỉ trả trường cần hiển thị |
| `/api/admin/users` | Các action quản lý hiện có | Tái sử dụng sau khi rà quyền và validation |
| `/api/admin/blog` | `list`, `detail` | Bổ sung bộ lọc status, tác giả, ngày gửi và thông tin phiên bản |
| `/api/admin/blog` | `approve`, `reject`, `hide` (mới) | Nhận ID/slug, `expectedVersion`, lý do khi cần; kiểm tra `BLOG_MODERATE` |
| `/api/admin/overview` | `export` (mới) | Trả CSV tổng hợp từ cùng bộ lọc; không trả dữ liệu nhạy cảm |

Đề xuất thêm cho bài viết/revision: `status`, `version`, `authorId`, `submittedAt`, `reviewedAt`, `reviewedBy`, `rejectionReason`, `publishedAt`, `updatedAt`. Lịch sử thay đổi lưu riêng hoặc append-only có kiểm soát; không ghi đè dấu vết lần duyệt cũ. Tài khoản bổ sung `lastActiveAt` cập nhật có tiết lưu để tránh ghi DB mỗi request.

Chống duyệt đè: cập nhật với điều kiện ID, status hiện tại và `expectedVersion`. Không khớp trả `409`, yêu cầu tải lại; gửi lặp phải không tạo hai sự kiện xuất bản. Sau duyệt cập nhật số badge, danh sách, overview và làm mới cache blog theo API cache của Next.js đang cài.

Mã lỗi thống nhất: `401` chưa đăng nhập, `403` thiếu quyền, `404` không có bản ghi, `409` xung đột, `422` dữ liệu không hợp lệ. UI giữ trạng thái và báo lỗi dễ hiểu.

Index đề xuất theo truy vấn thật: bài viết `(status, submittedAt, _id)`, `(authorId, status)`; tài khoản `createdAt`, `lastActiveAt`; lịch sử `(targetId, createdAt)`. Dùng sort ổn định và giới hạn `limit`; xem query plan trước khi thêm index trùng.

## 10. Chuyển đổi dữ liệu

1. Sao lưu và thống kê dữ liệu trước migration, kiểm tra trên dữ liệu thử.
2. Bài cũ có `published !== false` chuyển thành `published`; bài cũ `published === false` chuyển thành `hidden`. Không tự chuyển thành `pending`.
3. Không bịa tác giả, ngày gửi hoặc ngày duyệt cho bài cũ. Thiếu dữ liệu thì trả `null` và UI ghi “Chưa có thông tin”.
4. Trong giai đoạn tương thích, server đồng bộ `published` từ status khi ghi; mọi truy vấn blog công khai phải đọc bản được duyệt. Không cho body update cũ bypass kiểm duyệt.
5. Thêm version mặc định có xác định; triển khai reader tương thích trước, chạy migration có thể chạy lại an toàn, rồi mới bật thao tác duyệt mới. Không rollback bằng cách xuất bản bài pending.
6. Cập nhật policy phân giải quyền của role admin ở mọi request; dữ liệu phiên cũ phải được tái xác minh, không tiếp tục dùng danh sách quyền tất cả đã cache.

## 11. Responsive và trạng thái giao diện

Desktop từ 1280px: sidebar cố định, KPI bốn cột, nội dung hai cột. Tablet 768–1279px: sidebar thu gọn, KPI hai cột, biểu đồ và danh sách có thể xếp dọc. Mobile dưới 768px: sidebar thành drawer, KPI hai cột hoặc một cột khi cần; bảng chuyển card hoặc cuộn ngang trong vùng riêng, không làm tràn toàn trang. Trang chi tiết có thanh hành động dưới cùng và padding tránh che nội dung.

Skeleton khi tải; không hiện số 0 trước khi API trả về. Empty state riêng cho chưa có người dùng, không có kết quả lọc và không có bài chờ duyệt. Lỗi tải có nút thử lại, không xóa dữ liệu hợp lệ đang xem khi refresh thất bại. Khi đang lưu, khóa nút liên quan; chỉ cập nhật thành công sau phản hồi server.

Label rõ ràng cho input; bảng có header đúng nghĩa; nút icon có tên truy cập; badge trạng thái có chữ. Hỗ trợ Tab, Enter, Escape, focus hiển thị và trả focus về vị trí cũ khi đóng dialog. Biểu đồ có bảng/tóm tắt số liệu để người dùng không phụ thuộc màu hoặc hover. Màu chữ phải đạt tương phản WCAG AA khi hiện thực.

## 12. Kế hoạch triển khai theo dependency

1. **Policy và dữ liệu:** chốt danh sách quyền admin, sửa phân giải quyền, chặn học ở API, thêm trạng thái/revision và migration có kiểm soát.
2. **Khung giao diện:** cập nhật AppShell chọn AdminShell, điều hướng sau login, route/layout admin theo Next.js cài trong dự án, giữ provider cần thiết và tránh lặp sidebar.
3. **Người dùng:** kết nối danh sách, bộ lọc, phân trang, dialog tài khoản và bảo vệ admin cuối cùng.
4. **Duyệt bài:** thêm action và validation, kiểm soát version, chi tiết nội dung, từ chối có lý do, làm mới blog công khai.
5. **Thống kê:** thêm aggregation, tracking hoạt động có tiết lưu, biểu đồ, badge và xuất CSV.
6. **Hoàn thiện:** responsive, accessibility, trạng thái lỗi/rỗng, kiểm thử phân quyền và build.

Component đề xuất: `AdminShell`, `AdminSidebar`, `AdminHeader`, `AdminOverview`, `AdminMetricCard`, `AdminUsersTable`, `AdminUserDialog`, `AdminPostsTable`, `AdminPostReview`, `AdminStatusBadge`. Đây là tên dự kiến, chưa phải file đã tạo. CSS nên có phạm vi `.admin-*` hoặc CSS Modules để tránh tác động giao diện người học.

## 13. Tiêu chí nghiệm thu

- Admin đăng nhập vào `/admin`, chỉ có ba mục Thống kê, Người dùng, Duyệt bài viết; không có nút/route học sử dụng được với phiên admin.
- Gọi trực tiếp API học với admin nhận `403`; user chưa login nhận `401`; quyền thiếu bị chặn ngay ở server.
- Các thao tác tài khoản hợp lệ hoạt động; không tự khóa hoặc loại admin cuối cùng; khóa tài khoản tác động đến phiên hiện có.
- Bài pending không lộ ở blog công khai; duyệt đúng revision mới xuất bản; từ chối bắt buộc lý do; hai admin duyệt đồng thời không ghi đè nhau.
- Bản sửa của bài đã xuất bản không xuất hiện công khai trước khi được duyệt; bài hidden cũ không bị migration xuất bản lại.
- Tổng biểu đồ khớp dữ liệu, khoảng ngày và timezone đúng; số phần trăm không lỗi khi kỳ trước bằng 0; thiếu nguồn dữ liệu được nói rõ.
- Search/filter/phân trang kết hợp đúng, UI có loading/empty/error, không giữ badge cũ sau mutation thành công.
- Kiểm tra trực quan ở 1440px, 1024px và 390px; điều khiển được bằng bàn phím, không tràn trang hoặc che nút.
- Chạy test phù hợp trong `tests/admin.test.mjs`, `tests/accounts.test.mjs`, `tests/blog.test.mjs`, bổ sung ca có ý nghĩa cho chặn API, chuyển trạng thái và migration; chạy `npm test` và `npm run build` sau khi triển khai.

Các test/build trên là yêu cầu cho giai đoạn viết code, chưa được thực hiện bởi gói thiết kế này.
