import { pick } from "./i18n.js";
import { roleName } from "./permissions.js";

// The words of the activity log. The log itself keeps only the codes, so that
// it can be read in either language.

export const activityGroups = {
  access: ["Tài khoản", "Аккаунт"],
  page: ["Mở trang", "Страницы"],
  study: ["Học tập", "Учёба"],
  chat: ["Tin nhắn & góp ý", "Сообщения и отзывы"],
  social: ["Cộng đồng", "Сообщество"],
  admin: ["Quản trị", "Управление"],
};

/** What can be logged: its group and its name in both languages. */
export const activityKinds = {
  setup: ["access", "Thiết lập hệ thống", "Первоначальная настройка"],
  login: ["access", "Đăng nhập", "Вход"],
  "login-google": ["access", "Đăng nhập bằng Google", "Вход через Google"],
  "login-failed": ["access", "Nhập sai mật khẩu", "Неверный пароль"],
  register: ["access", "Tạo tài khoản bằng Google", "Регистрация через Google"],
  logout: ["access", "Đăng xuất", "Выход"],
  "password-change": ["access", "Đổi mật khẩu", "Смена пароля"],
  "password-reset": [
    "access",
    "Đặt lại mật khẩu bằng mã khôi phục",
    "Сброс пароля по коду",
  ],
  "reset-request": ["access", "Báo quên mật khẩu", "Запрос сброса пароля"],
  "recovery-code": ["access", "Tạo mã khôi phục", "Создан код восстановления"],
  "google-link": ["access", "Liên kết Google", "Привязка Google"],
  "google-unlink": ["access", "Bỏ liên kết Google", "Отвязка Google"],
  profile: ["access", "Sửa hồ sơ", "Изменение профиля"],
  avatar: ["access", "Đổi ảnh đại diện", "Смена фото профиля"],

  page: ["page", "Mở trang", "Открыта страница"],

  "exam-start": ["study", "Bắt đầu làm bài", "Начат тест"],
  "exam-generate": ["study", "Tạo đề mới bằng AI", "Создан тест с ИИ"],
  "exam-seed": ["study", "Thêm đề mẫu vào kho", "Добавлены шаблонные тесты"],
  "exam-submit": ["study", "Nộp bài", "Тест сдан"],
  "answer-check": ["study", "Kiểm tra câu trả lời", "Проверка ответа"],
  recording: ["study", "Ghi âm bài nói", "Запись устного ответа"],
  assistant: ["study", "Hỏi trợ lý Masha", "Вопрос помощнице Маше"],
  translate: ["study", "Dịch với Masha", "Перевод с Машей"],

  message: ["chat", "Gửi tin nhắn", "Отправка сообщений"],
  "message-edit": ["chat", "Sửa tin nhắn", "Правка сообщения"],
  "message-unsend": ["chat", "Thu hồi tin nhắn", "Отзыв сообщения"],
  "chat-clear": ["chat", "Xóa cuộc trò chuyện", "Удаление переписки"],
  "group-create": ["chat", "Tạo nhóm chat", "Создана группа"],
  "group-change": ["chat", "Thay đổi nhóm chat", "Изменение группы"],
  call: ["chat", "Gọi điện", "Звонок"],
  block: ["chat", "Chặn người khác", "Блокировка человека"],
  unblock: ["chat", "Bỏ chặn", "Снятие блокировки"],
  feedback: ["chat", "Gửi góp ý", "Отправлен отзыв"],

  post: ["social", "Đăng bài", "Публикация"],
  "post-edit": ["social", "Sửa bài đăng", "Правка публикации"],
  "post-delete": ["social", "Xóa bài đăng", "Удаление публикации"],
  comment: ["social", "Bình luận", "Комментарий"],
  "comment-delete": ["social", "Xóa bình luận", "Удаление комментария"],
  react: ["social", "Bày tỏ cảm xúc", "Реакция"],
  vote: ["social", "Bình chọn", "Голосование"],
  story: ["social", "Đăng tin", "Новая история"],
  "story-delete": ["social", "Xóa tin", "Удаление истории"],
  befriend: ["social", "Kết bạn", "Добавление в друзья"],
  unfriend: ["social", "Hủy kết bạn", "Удаление из друзей"],
  report: ["social", "Báo cáo nội dung", "Жалоба"],
  "report-close": ["admin", "Xử lý báo cáo cộng đồng", "Жалоба рассмотрена"],

  announce: ["admin", "Gửi thông báo chung", "Общее объявление"],
  // The rest are `section.action` of the admin API.
  "overview.export": ["admin", "Xuất báo cáo tổng quan", "Экспорт сводки"],
  "users.create": ["admin", "Tạo tài khoản", "Создан аккаунт"],
  "users.update": [
    "admin",
    "Sửa vai trò / trạng thái tài khoản",
    "Изменены роли или статус",
  ],
  "users.unlock": ["admin", "Gỡ tạm khóa đăng nhập", "Снята блокировка входа"],
  "users.password": ["admin", "Đặt lại mật khẩu cho", "Сброшен пароль"],
  "users.recovery": ["admin", "Cấp mã khôi phục cho", "Выдан код"],
  "users.dismiss-reset": [
    "admin",
    "Bỏ qua yêu cầu quên mật khẩu",
    "Закрыт запрос сброса пароля",
  ],
  "users.export": ["admin", "Xuất danh sách tài khoản", "Экспорт аккаунтов"],
  "roles.create": ["admin", "Tạo vai trò", "Создана роль"],
  "roles.update": ["admin", "Sửa vai trò", "Изменена роль"],
  "roles.delete": ["admin", "Xóa vai trò", "Удалена роль"],
  "roles.assign": ["admin", "Gán / gỡ vai trò", "Назначены роли"],
  "modules.create": ["admin", "Tạo module menu", "Создан модуль меню"],
  "modules.update": ["admin", "Sửa module menu", "Изменён модуль меню"],
  "modules.toggle": ["admin", "Ẩn / hiện module menu", "Показ модуля меню"],
  "modules.delete": ["admin", "Xóa module menu", "Удалён модуль меню"],
  "operations.create": ["admin", "Tạo chức năng menu", "Создан пункт меню"],
  "operations.update": ["admin", "Sửa chức năng menu", "Изменён пункт меню"],
  "operations.toggle": [
    "admin",
    "Ẩn / hiện chức năng menu",
    "Показ пункта меню",
  ],
  "operations.delete": ["admin", "Xóa chức năng menu", "Удалён пункт меню"],
  "exams.create": ["admin", "Tạo bộ bài tập", "Создан тест"],
  "exams.update": ["admin", "Sửa bộ bài tập", "Изменён тест"],
  "exams.delete": ["admin", "Xóa bộ bài tập", "Удалён тест"],
  "exams.seed": ["admin", "Thêm đề mẫu vào kho", "Добавлены шаблонные тесты"],
  "exams.export": ["admin", "Xuất danh sách bài tập", "Экспорт тестов"],
  "exams.import": [
    "admin",
    "Nhập hàng loạt đề / câu hỏi",
    "Импорт тестов / вопросов",
  ],
  "questions.create": ["admin", "Thêm câu hỏi", "Добавлен вопрос"],
  "questions.upload-audio": [
    "admin",
    "Tải lên file nghe câu hỏi",
    "Загружено аудио вопроса",
  ],
  "questions.delete": ["admin", "Xóa câu hỏi", "Удалён вопрос"],
  "questions.export": ["admin", "Xuất câu hỏi", "Экспорт вопросов"],
  "classes.create": ["admin", "Tạo lớp học", "Создан класс"],
  "classes.update": ["admin", "Sửa lớp học", "Изменён класс"],
  "classes.delete": ["admin", "Xóa lớp học", "Удалён класс"],
  "classes.assign": ["admin", "Giao bài tập", "Выдано задание"],
  "classes.remove-assignment": ["admin", "Gỡ bài đã giao", "Снято задание"],
  "classes.grade-submission": [
    "admin",
    "Chấm bài học viên",
    "Оценена работа ученика",
  ],
  "classes.export": ["admin", "Xuất bảng điểm lớp", "Экспорт оценок класса"],
  "classes.report": ["admin", "Xem báo cáo tuần lớp học", "Недельный отчёт"],
  "blog.create": ["admin", "Viết bài blog", "Написана статья"],
  "blog.generate": ["admin", "Tạo bài blog bằng AI", "Статья создана с ИИ"],
  "blog.seed": ["admin", "Thêm bài blog mẫu", "Добавлены примеры статей"],
  "blog.update": ["admin", "Sửa bài blog", "Изменена статья"],
  "blog.delete": ["admin", "Xóa bài blog", "Удалена статья"],
  "blog.approve": ["admin", "Duyệt bài blog", "Одобрена статья"],
  "blog.reject": ["admin", "Từ chối bài blog", "Отклонена статья"],
  "blog.hide": ["admin", "Ẩn bài blog", "Скрыта статья"],
  "feedback.update": ["admin", "Xử lý góp ý", "Обработан отзыв"],
  "feedback.delete": ["admin", "Xóa góp ý", "Удалён отзыв"],
  "feedback.export": ["admin", "Xuất góp ý", "Экспорт отзывов"],
  "activity.export": ["admin", "Xuất nhật ký hoạt động", "Экспорт журнала"],
};

export const activityPages = {
  "/": ["Trang chủ (Blog & Cộng đồng)", "Главная (блог и сообщество)"],
  "/blog": ["Bài viết blog", "Статья блога"],
  "/portal": ["Trang chính", "Главная"],
  "/assignments": ["Bài tập được giao", "Назначенные задания"],
  "/mistakes": ["Ngân hàng câu sai", "Работа над ошибками"],
  "/vocab": ["Sổ từ vựng & Drill", "Словарь и тренажёры"],
  "/practice": ["Luyện tập", "Тренировка"],
  "/library": ["Kho đề đã lưu", "Банк тестов"],
  "/exam": ["Làm bài", "Задание"],
  "/result": ["Kết quả", "Результаты"],
  "/history": ["Lịch sử làm bài", "История попыток"],
  "/guide": ["Cách học hiệu quả", "Методика"],
  "/messages": ["Tin nhắn", "Сообщения"],
  "/notifications": ["Thông báo", "Уведомления"],
  "/feedback": ["Góp ý & Phản ánh", "Отзывы и обращения"],
  "/profile": ["Thông tin cá nhân", "Личный профиль"],
  "/admin": ["Thống kê tổng quan", "Сводка"],
  "/admin/users": ["Quản lý người dùng", "Пользователи"],
  "/admin/activity": ["Nhật ký hoạt động", "Журнал действий"],
  "/admin/roles": ["Vai trò & quyền", "Роли и права"],
  "/admin/modules": ["Quản lý Module", "Модули меню"],
  "/admin/operations": ["Quản lý Chức năng", "Операции меню"],
  "/admin/exercises": ["Quản lý bài tập", "Задания и тесты"],
  "/admin/classes": ["Lớp học & Giao bài", "Классы и задания"],
  "/admin/posts": ["Duyệt & Quản lý bài viết", "Статьи и модерация"],
  "/admin/feedback": ["Góp ý bạn đọc", "Отзывы читателей"],
};

const notes = {
  practice: ["luyện tập", "тренировка"],
  exam: ["thi", "экзамен"],
  locked: ["khóa tài khoản", "аккаунт заблокирован"],
  hidden: ["ẩn", "скрыто"],
  shown: ["hiện", "показано"],
  unscored: ["chờ chấm tự luận", "ждёт проверки"],
};

/**
 * The page a path belongs to, by its key in `activityPages`: `/history/12` is
 * "/history". Null when the log does not follow that page.
 */
export function activityPageOf(pathname) {
  if (typeof pathname !== "string") return null;
  let path = pathname;
  while (path) {
    if (Object.hasOwn(activityPages, path)) return path;
    path = path.slice(0, path.lastIndexOf("/"));
  }
  return null;
}

export const activityName = (kind, lang) =>
  Object.hasOwn(activityKinds, kind)
    ? pick(lang, ...activityKinds[kind].slice(1))
    : kind;

/** One line on what the activity was about; empty when its name says it all. */
export function activityDetail(
  { page, target, roles, note, count, score },
  lang,
) {
  return [
    page && activityPages[page] && pick(lang, ...activityPages[page]),
    target,
    roles?.map((role) => roleName(role, lang)).join(", "),
    note && notes[note] && pick(lang, ...notes[note]),
    count && pick(lang, `${count} câu`, `вопросов: ${count}`),
    Number.isFinite(score) &&
      pick(lang, `${score}/100 điểm`, `${score}/100 баллов`),
  ]
    .filter(Boolean)
    .join(" · ");
}
