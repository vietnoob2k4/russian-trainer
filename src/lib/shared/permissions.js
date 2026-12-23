// The permission catalogue: modules own operations, roles are granted operation
// codes, users hold roles. Codes are checked by the server, so they live in
// code; which role holds which code is data and is edited at /admin.
//
// `view` is a module's basic operation, implied by all its others. It opens the
// module's `section` of the admin page, where there is one.
export const modules = [
  {
    code: "LIBRARY",
    name: ["Tạo đề luyện", "Создание тестов"],
    operations: [
      ["EXAM_GENERATE", "Tạo đề mới bằng AI", "Создавать тесты с ИИ"],
      ["EXAM_SEED", "Thêm bộ đề mẫu vào kho", "Добавлять шаблонные тесты"],
    ],
  },
  {
    code: "CHAT",
    view: "CHAT_USE",
    name: ["Nhắn tin", "Сообщения"],
    operations: [
      [
        "CHAT_USE",
        "Nhắn tin với giáo viên và người quản lý",
        "Писать преподавателям и администраторам",
      ],
      [
        "CHAT_ANYONE",
        "Nhắn cho bất kỳ ai và nhận câu hỏi của học viên",
        "Писать всем и получать вопросы учеников",
      ],
    ],
  },
  {
    code: "OVERVIEW",
    section: "overview",
    view: "OVERVIEW_VIEW",
    name: ["Tổng quan", "Обзор"],
    operations: [["OVERVIEW_VIEW", "Xem số liệu tổng quan", "Видеть сводку"]],
  },
  {
    code: "USERS",
    section: "users",
    view: "USER_VIEW",
    name: ["Tài khoản", "Аккаунты"],
    operations: [
      ["USER_VIEW", "Xem danh sách tài khoản", "Видеть список аккаунтов"],
      ["USER_CREATE", "Tạo tài khoản", "Создавать аккаунты"],
      [
        "USER_UPDATE",
        "Gán vai trò, khóa và mở khóa",
        "Назначать роли, блокировать и разблокировать",
      ],
      [
        "USER_PASSWORD",
        "Đặt lại mật khẩu, cấp mã khôi phục",
        "Сбрасывать пароли, выдавать коды",
      ],
    ],
  },
  {
    code: "ROLES",
    section: "roles",
    view: "ROLE_VIEW",
    name: ["Vai trò & quyền", "Роли и права"],
    operations: [
      ["ROLE_VIEW", "Xem vai trò và quyền", "Видеть роли и права"],
      ["ROLE_MANAGE", "Thêm, sửa, xóa vai trò", "Изменять роли"],
    ],
  },
  {
    code: "EXAMS",
    section: "exams",
    view: "EXAM_VIEW",
    name: ["Đề thi", "Тесты"],
    operations: [
      ["EXAM_VIEW", "Xem đề và đáp án", "Видеть тесты и ответы"],
      ["EXAM_MANAGE", "Đổi tên, ẩn và khôi phục đề", "Изменять и скрывать"],
    ],
  },
  {
    code: "QUESTIONS",
    section: "questions",
    view: "QUESTION_VIEW",
    name: ["Câu hỏi", "Вопросы"],
    operations: [
      ["QUESTION_VIEW", "Xem câu hỏi và đáp án", "Видеть вопросы и ответы"],
    ],
  },
  {
    code: "BLOG",
    section: "blog",
    view: "BLOG_VIEW",
    name: ["Bài viết Blog", "Блог"],
    operations: [
      ["BLOG_VIEW", "Xem danh sách bài viết", "Видеть список статей"],
      ["BLOG_CREATE", "Tạo bài viết", "Создавать статьи"],
      ["BLOG_UPDATE", "Sửa, ẩn và hiện bài viết", "Изменять и скрывать статьи"],
      ["BLOG_DELETE", "Xóa bài viết", "Удалять статьи"],
    ],
  },
  {
    code: "ATTEMPTS",
    section: "attempts",
    view: "ATTEMPT_VIEW",
    name: ["Bài làm", "Попытки"],
    operations: [
      [
        "ATTEMPT_VIEW",
        "Xem bài làm của mọi tài khoản",
        "Видеть попытки всех аккаунтов",
      ],
    ],
  },
  {
    code: "SETTINGS",
    section: "settings",
    view: "SETTINGS_VIEW",
    name: ["Hệ thống", "Система"],
    operations: [
      ["SETTINGS_VIEW", "Xem trạng thái hệ thống", "Видеть состояние системы"],
    ],
  },
];

export const allPermissions = modules.flatMap((module) =>
  module.operations.map(([code]) => code),
);

export const ADMIN_ROLE = "admin";
/** `admin` always holds every operation; the other two are only defaults. */
export const builtInRoles = {
  admin: { name: ["Quản trị viên", "Администратор"] },
  teacher: {
    name: ["Người ra đề", "Составитель"],
    permissions: ["EXAM_GENERATE", "EXAM_SEED", "CHAT_USE", "CHAT_ANYONE"],
  },
  student: { name: ["Người làm bài", "Ученик"], permissions: ["CHAT_USE"] },
};

/** Known codes only, in catalogue order, with each module's `view` implied. */
export function normalizePermissions(codes) {
  const wanted = new Set(codes);
  for (const { view, operations } of modules)
    if (view && operations.some(([code]) => wanted.has(code))) wanted.add(view);
  return allPermissions.filter((code) => wanted.has(code));
}

export const hasPermissions = (user, codes) =>
  codes.every((code) => !!user?.permissions?.includes(code));

/** Whether `actor` may hand out, or act on someone holding, these rights. */
export const covers = (actor, { isAdmin, permissions }) =>
  !!actor?.isAdmin || (!isAdmin && hasPermissions(actor, permissions));

/** The admin menu of one user: the modules whose section they may open. */
export const adminSections = (user) =>
  modules.filter(
    ({ section, view }) => section && hasPermissions(user, [view]),
  );

/**
 * Whether `from` may write to `to`. One of the two has to hold CHAT_ANYONE, so
 * by default learners reach staff and staff reach learners, but learners do
 * not reach each other.
 */
export const canMessage = (from, to) =>
  from.id !== to.id &&
  !to.disabled &&
  hasPermissions(from, ["CHAT_USE"]) &&
  hasPermissions(to, ["CHAT_USE"]) &&
  (hasPermissions(from, ["CHAT_ANYONE"]) ||
    hasPermissions(to, ["CHAT_ANYONE"]));

export function roleName(role, lang) {
  const builtIn = Object.hasOwn(builtInRoles, role.code)
    ? builtInRoles[role.code].name
    : null;
  return builtIn ? builtIn[lang === "ru" ? 1 : 0] : role.name;
}
