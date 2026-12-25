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
    code: "SOCIAL",
    name: ["Cộng đồng", "Сообщество"],
    operations: [
      [
        "SOCIAL_MODERATE",
        "Xử lý báo cáo, gỡ bài viết và bình luận",
        "Разбирать жалобы, удалять публикации и комментарии",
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
      [
        "USER_ACTIVITY",
        "Xem nhật ký hoạt động của mọi tài khoản",
        "Видеть журнал действий всех аккаунтов",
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
    code: "CLASSES",
    section: "classes",
    view: "CLASS_VIEW",
    name: ["Lớp học & Giao bài", "Классы и задания"],
    operations: [
      [
        "CLASS_VIEW",
        "Xem lớp học và tiến độ học viên",
        "Видеть классы и задания",
      ],
      [
        "CLASS_MANAGE",
        "Tạo, sửa lớp và quản lý học viên trong lớp",
        "Управлять классами и составом учеников",
      ],
      [
        "ASSIGNMENT_MANAGE",
        "Giao bài tập cho lớp và theo dõi bài nộp",
        "Назначать задания классам и проверять сдачу",
      ],
    ],
  },
  {
    code: "BLOG",
    section: "blog",
    view: "BLOG_VIEW",
    name: ["Bài viết Blog", "Блог"],
    operations: [
      ["BLOG_VIEW", "Xem danh sách bài viết", "Видеть список статей"],
      [
        "BLOG_MODERATE",
        "Duyệt, từ chối và ẩn bài viết",
        "Одобрять, отклонять и скрывать статьи",
      ],
      ["BLOG_CREATE", "Tạo bài viết", "Создавать статьи"],
      ["BLOG_UPDATE", "Sửa, ẩn và hiện bài viết", "Изменять и скрывать статьи"],
      ["BLOG_DELETE", "Xóa bài viết", "Удалять статьи"],
    ],
  },
  {
    code: "FEEDBACK",
    section: "feedback",
    view: "FEEDBACK_VIEW",
    name: ["Góp ý", "Отзывы"],
    operations: [
      ["FEEDBACK_VIEW", "Xem góp ý của người đọc", "Видеть отзывы читателей"],
      [
        "FEEDBACK_MANAGE",
        "Đánh dấu đã xử lý và xóa góp ý",
        "Отмечать и удалять отзывы",
      ],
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
export const ADMIN_PERMISSIONS = [
  "CHAT_USE",
  "CHAT_ANYONE",
  "SOCIAL_MODERATE",
  "OVERVIEW_VIEW",
  "USER_VIEW",
  "USER_CREATE",
  "USER_UPDATE",
  "USER_PASSWORD",
  "USER_ACTIVITY",
  "ROLE_VIEW",
  "ROLE_MANAGE",
  "EXAM_VIEW",
  "EXAM_MANAGE",
  "QUESTION_VIEW",
  "CLASS_VIEW",
  "CLASS_MANAGE",
  "ASSIGNMENT_MANAGE",
  "BLOG_VIEW",
  "BLOG_MODERATE",
  "BLOG_CREATE",
  "BLOG_UPDATE",
  "BLOG_DELETE",
  "FEEDBACK_VIEW",
  "FEEDBACK_MANAGE",
  "ATTEMPT_VIEW",
  "SETTINGS_VIEW",
];
/** `admin` holds explicit operational and communication permissions; no study or exam taking. */
export const builtInRoles = {
  admin: {
    name: ["Quản trị viên", "Администратор"],
    permissions: ADMIN_PERMISSIONS,
  },
  teacher: {
    name: ["Người ra đề", "Составитель"],
    permissions: [
      "EXAM_GENERATE",
      "EXAM_SEED",
      "CHAT_USE",
      "CHAT_ANYONE",
      "CLASS_VIEW",
      "CLASS_MANAGE",
      "ASSIGNMENT_MANAGE",
    ],
  },
  student: { name: ["Người làm bài", "Ученик"], permissions: ["CHAT_USE"] },
};

/** Rights that teacher roles may never hold: account management & role/permission setup. */
export const TEACHER_RESTRICTED_PERMISSIONS = [
  "USER_VIEW",
  "USER_CREATE",
  "USER_UPDATE",
  "USER_PASSWORD",
  "USER_ACTIVITY",
  "ROLE_VIEW",
  "ROLE_MANAGE",
];

export function isTeacherRoleCode(code = "") {
  const c = String(code || "")
    .trim()
    .toLowerCase();
  return c === "teacher" || /^giao[-_]?vien/.test(c);
}

export const isTeacherUser = (user) =>
  !user?.isAdmin &&
  (user?.roles || []).some((role) => isTeacherRoleCode(role.code));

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
  isAdmin ? !!actor?.isAdmin : hasPermissions(actor, permissions);

/** The admin menu of one user: the modules whose section they may open. */
export const adminSections = (user) =>
  modules.filter(
    ({ section, view }) => section && hasPermissions(user, [view]),
  );

const STUDY_PATHS = [
  "/portal",
  "/assignments",
  "/mistakes",
  "/vocab",
  "/practice",
  "/library",
  "/history",
  "/guide",
  "/exam",
  "/result",
];

/**
 * Whether the overview of `user` covers only the blog: they work on articles
 * but may not see accounts, which the system-wide overview reports on.
 */
export const usesBlogOverview = (user) =>
  !user?.isAdmin &&
  hasPermissions(user, ["OVERVIEW_VIEW", "BLOG_VIEW"]) &&
  !hasPermissions(user, ["USER_VIEW"]);

/** Whether `user` belongs to any admin/management workspace (not a plain learner). */
export const isAdminWorkspaceUser = (user) =>
  !!user?.isAdmin || adminSections(user).length > 0;

/**
 * Whether `user` may open learner study/practice routes. Pure learners and
 * teachers with exam-authoring rights can study; admins and non-study staff
 * (e.g. bloggers, moderators, feedback managers) stay in the management shell.
 */
export const canUseStudyRoutes = (user) =>
  !user?.isAdmin &&
  (!user ||
    adminSections(user).length === 0 ||
    hasPermissions(user, ["EXAM_GENERATE"]) ||
    hasPermissions(user, ["EXAM_SEED"]));

export const isStudyPathname = (pathname = "") =>
  STUDY_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** Default authenticated home route for each account role. */
export function landingPathFor(user) {
  if (!user) return "/portal";
  if (user.isAdmin) return "/admin";
  const sections = adminSections(user);
  if (!sections.length) return "/portal";
  if (isTeacherUser(user) && hasPermissions(user, ["CLASS_VIEW"])) {
    return "/admin/classes";
  }
  if (hasPermissions(user, ["OVERVIEW_VIEW"])) return "/admin";
  if (hasPermissions(user, ["BLOG_VIEW"])) return "/admin/posts";
  if (hasPermissions(user, ["CLASS_VIEW"])) return "/admin/classes";
  if (hasPermissions(user, ["EXAM_VIEW"])) return "/admin/exercises";
  if (hasPermissions(user, ["USER_VIEW"])) return "/admin/users";
  if (hasPermissions(user, ["ROLE_VIEW"])) return "/admin/roles";
  if (hasPermissions(user, ["FEEDBACK_VIEW"])) return "/admin/feedback";
  return "/admin";
}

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

/**
 * Groups follow the same rule: one of the members has to hold CHAT_ANYONE. A
 * group whose last teacher left can still be read, but not written to.
 */
export const canMessageGroup = (members) =>
  members.some(
    (member) =>
      !member.disabled && hasPermissions(member, ["CHAT_USE", "CHAT_ANYONE"]),
  );

export function roleName(role, lang) {
  const builtIn = Object.hasOwn(builtInRoles, role.code)
    ? builtInRoles[role.code].name
    : null;
  return builtIn ? builtIn[lang === "ru" ? 1 : 0] : role.name;
}
