import { randomUUID } from "node:crypto";
import {
  adminSections,
  allPermissions,
  canUseStudyRoutes,
  hasPermissions,
  isTeacherUser,
} from "../../shared/permissions.js";

const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });

function foldText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

export const MODULE_ICONS = [
  "chart",
  "users",
  "shield",
  "layers",
  "exercises",
  "book",
  "blog",
  "message",
  "globe",
  "sliders",
];

const DEFAULT_MODULES = [
  {
    _id: "mod-overview",
    code: "OVERVIEW",
    name: "Tổng quan & Thống kê",
    nameRu: "Статистика и обзор",
    icon: "chart",
    order: 1,
    isShow: true,
    link: "/admin",
    classCss: "",
  },
  {
    _id: "mod-users-access",
    code: "USERS_ACCESS",
    name: "Người dùng & Phân quyền",
    nameRu: "Пользователи и доступ",
    icon: "users",
    order: 2,
    isShow: true,
    link: "/admin/users",
    classCss: "",
  },
  {
    _id: "mod-exercises",
    code: "EXERCISES",
    name: "Quản lý bài tập",
    nameRu: "Задания и тесты",
    icon: "exercises",
    order: 3,
    isShow: true,
    link: "/admin/exercises",
    classCss: "",
  },
  {
    _id: "mod-classes",
    code: "CLASSES",
    name: "Lớp học & Giao bài",
    nameRu: "Классы и задания",
    icon: "users",
    order: 3,
    isShow: true,
    link: "/admin/classes",
    classCss: "",
  },
  {
    _id: "mod-content",
    code: "CONTENT",
    name: "Nội dung & Góp ý",
    nameRu: "Контент и отзывы",
    icon: "blog",
    order: 4,
    isShow: true,
    link: "/admin/posts",
    classCss: "",
  },
  {
    _id: "mod-teaching",
    code: "LEARNING",
    name: "Học tập & Luyện thi",
    nameRu: "Обучение и тесты",
    icon: "book",
    order: 5,
    isShow: true,
    link: "/portal",
    classCss: "",
  },
  {
    _id: "mod-communication",
    code: "COMMUNICATION",
    name: "Trao đổi & Tin nhắn",
    nameRu: "Чат и сообщения",
    icon: "message",
    order: 6,
    isShow: true,
    link: "/messages",
    classCss: "",
  },
  {
    _id: "mod-system",
    code: "SYSTEM_PROFILE",
    name: "Tài khoản cá nhân",
    nameRu: "Личный кабинет",
    icon: "sliders",
    order: 7,
    isShow: true,
    link: "/profile",
    classCss: "",
  },
  {
    _id: "mod-public",
    code: "PUBLIC",
    name: "Cổng công khai",
    nameRu: "Публичный блог",
    icon: "globe",
    order: 8,
    isShow: true,
    link: "/",
    classCss: "",
  },
];

const DEFAULT_OPERATIONS = [
  {
    _id: "op-overview-view",
    moduleId: "mod-overview",
    code: "OVERVIEW_DASHBOARD",
    name: "Thống kê tổng quan",
    nameRu: "Сводка и графики",
    permissionCode: "OVERVIEW_VIEW",
    url: "/admin",
    order: 1,
    isShow: true,
  },
  {
    _id: "op-users-list",
    moduleId: "mod-users-access",
    code: "USER_LIST",
    name: "Người dùng",
    nameRu: "Пользователи",
    permissionCode: "USER_VIEW",
    url: "/admin/users",
    order: 1,
    isShow: true,
  },
  {
    _id: "op-roles-user-role",
    moduleId: "mod-users-access",
    code: "USER_ROLE_MANAGE",
    name: "Vai trò & User-Role",
    nameRu: "Роли и права (User-Role)",
    permissionCode: "ROLE_VIEW",
    url: "/admin/roles",
    order: 2,
    isShow: true,
  },
  {
    _id: "op-modules-manage",
    moduleId: "mod-users-access",
    code: "MODULE_MANAGE",
    name: "Quản lý Module",
    nameRu: "Модули меню",
    permissionCode: "ROLE_VIEW",
    url: "/admin/modules",
    order: 3,
    isShow: true,
  },
  {
    _id: "op-operations-manage",
    moduleId: "mod-users-access",
    code: "OPERATION_MANAGE",
    name: "Quản lý Chức năng",
    nameRu: "Операции меню",
    permissionCode: "ROLE_VIEW",
    url: "/admin/operations",
    order: 4,
    isShow: true,
  },
  {
    _id: "op-users-activity",
    moduleId: "mod-users-access",
    code: "USER_ACTIVITY_LOG",
    name: "Nhật ký sử dụng",
    nameRu: "Журнал использования",
    permissionCode: "USER_ACTIVITY",
    url: "/admin/activity",
    order: 5,
    isShow: true,
  },
  {
    _id: "op-exercises-list",
    moduleId: "mod-exercises",
    code: "EXERCISE_EXAMS",
    name: "Bộ bài tập",
    nameRu: "Тесты и наборы",
    permissionCode: "EXAM_VIEW",
    url: "/admin/exercises",
    order: 1,
    isShow: true,
  },
  {
    _id: "op-questions-bank",
    moduleId: "mod-exercises",
    code: "EXERCISE_QUESTIONS",
    name: "Ngân hàng câu hỏi",
    nameRu: "Банк вопросов",
    permissionCode: "QUESTION_VIEW",
    url: "/admin/exercises?tab=questions",
    order: 2,
    isShow: true,
  },
  {
    _id: "op-posts-moderate",
    moduleId: "mod-content",
    code: "BLOG_POSTS_REVIEW",
    name: "Duyệt & Quản lý bài viết",
    nameRu: "Статьи и модерация",
    permissionCode: "BLOG_VIEW",
    url: "/admin/posts",
    order: 1,
    isShow: true,
  },
  {
    _id: "op-feedback-list",
    moduleId: "mod-content",
    code: "FEEDBACK_LIST",
    name: "Góp ý bạn đọc",
    nameRu: "Отзывы читателей",
    permissionCode: "FEEDBACK_VIEW",
    url: "/admin/feedback",
    order: 2,
    isShow: true,
  },
  {
    _id: "op-classes-list",
    moduleId: "mod-classes",
    code: "CLASS_LIST",
    name: "Quản lý lớp học",
    nameRu: "Мои классы",
    permissionCode: "CLASS_VIEW",
    url: "/admin/classes",
    order: 1,
    isShow: true,
  },
  {
    _id: "op-classes-assign",
    moduleId: "mod-classes",
    code: "CLASS_ASSIGNMENTS",
    name: "Giao bài tập",
    nameRu: "Выдать задание",
    permissionCode: "ASSIGNMENT_MANAGE",
    url: "/admin/classes?tab=assignments",
    order: 2,
    isShow: true,
  },
  {
    _id: "op-teaching-portal",
    moduleId: "mod-teaching",
    code: "TEACHING_PORTAL",
    name: "Trang chính",
    nameRu: "Главная",
    permissionCode: "",
    url: "/portal",
    order: 1,
    isShow: true,
  },
  {
    _id: "op-learning-assignments",
    moduleId: "mod-teaching",
    code: "LEARNING_ASSIGNMENTS",
    name: "Bài tập được giao",
    nameRu: "Назначенные задания",
    permissionCode: "",
    url: "/assignments",
    order: 2,
    isShow: true,
  },
  {
    _id: "op-teaching-practice",
    moduleId: "mod-teaching",
    code: "TEACHER_PRACTICE",
    name: "Luyện tập & Tạo đề",
    nameRu: "Тренировка и тесты",
    permissionCode: "",
    url: "/practice",
    order: 2,
    isShow: true,
  },
  {
    _id: "op-teaching-library",
    moduleId: "mod-teaching",
    code: "TEACHER_LIBRARY",
    name: "Kho đề đã lưu",
    nameRu: "Банк тестов",
    permissionCode: "",
    url: "/library",
    order: 3,
    isShow: true,
  },
  {
    _id: "op-teaching-history",
    moduleId: "mod-teaching",
    code: "LEARNING_HISTORY",
    name: "Lịch sử làm bài",
    nameRu: "История попыток",
    permissionCode: "",
    url: "/history",
    order: 4,
    isShow: true,
  },
  {
    _id: "op-teaching-guide",
    moduleId: "mod-teaching",
    code: "TEACHER_GUIDE",
    name: "Cách học hiệu quả",
    nameRu: "Методика",
    permissionCode: "",
    url: "/guide",
    order: 5,
    isShow: true,
  },
  {
    _id: "op-chat-messages",
    moduleId: "mod-communication",
    code: "CHAT_MESSAGES",
    name: "Tin nhắn trực tuyến",
    nameRu: "Сообщения",
    permissionCode: "CHAT_USE",
    url: "/messages",
    order: 1,
    isShow: true,
  },
  {
    _id: "op-user-feedback",
    moduleId: "mod-communication",
    code: "USER_FEEDBACK",
    name: "Góp ý & Phản ánh",
    nameRu: "Отзывы и обращения",
    permissionCode: "",
    url: "/feedback",
    order: 2,
    isShow: true,
  },
  {
    _id: "op-profile-view",
    moduleId: "mod-system",
    code: "ADMIN_PROFILE",
    name: "Thông tin cá nhân",
    nameRu: "Личный профиль",
    permissionCode: "",
    url: "/profile",
    order: 1,
    isShow: true,
  },
  {
    _id: "op-blog-public",
    moduleId: "mod-public",
    code: "PUBLIC_BLOG_LINK",
    name: "Blog tiếng Nga",
    nameRu: "Блог о русском",
    permissionCode: "",
    url: "/",
    order: 1,
    isShow: true,
  },
];

function validCode(raw, label) {
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (!/^[A-Z][A-Z0-9_-]{1,59}$/.test(code)) {
    throw fail(
      `${label} cần bắt đầu bằng chữ cái và gồm 2–60 ký tự A-Z, 0-9, _ hoặc -.`,
    );
  }
  return code;
}

function validUrl(raw) {
  const url = typeof raw === "string" ? raw.trim() : "";
  if (!url) return "";
  if (url.length > 250 || (!url.startsWith("/") && !url.startsWith("http"))) {
    throw fail("Đường dẫn cần bắt đầu bằng / và tối đa 250 ký tự.");
  }
  return url;
}

function validOrder(raw, fallback = 1) {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 9999) {
    throw fail("Thứ tự hiển thị cần là số nguyên 0–9999.");
  }
  return n;
}

export function createMenuStore(db, now = Date.now) {
  const modulesCol = db.collection("admin_modules");
  const opsCol = db.collection("admin_operations");
  let seedPromise = null;

  async function ensureSeeded() {
    if (!seedPromise) {
      seedPromise = (async () => {
        const count = await modulesCol.countDocuments({});
        if (count === 0) {
          const ts = new Date(now());
          for (const mod of DEFAULT_MODULES) {
            await modulesCol.updateOne(
              { _id: mod._id },
              { $setOnInsert: { ...mod, createdAt: ts, updatedAt: ts } },
              { upsert: true },
            );
          }
          const opCount = await opsCol.countDocuments({});
          if (opCount === 0) {
            for (const op of DEFAULT_OPERATIONS) {
              await opsCol.updateOne(
                { _id: op._id },
                { $setOnInsert: { ...op, createdAt: ts, updatedAt: ts } },
                { upsert: true },
              );
            }
          }
        } else {
          // One-time upgrade for existing DBs seeded before op-feedback-list existed
          const contentMod = await modulesCol.findOne({ _id: "mod-content" });
          if (contentMod && !contentMod._feedbackOpAdded) {
            const feedbackOp = DEFAULT_OPERATIONS.find(
              (o) => o._id === "op-feedback-list",
            );
            if (feedbackOp) {
              const ts = new Date(now());
              await opsCol.updateOne(
                { _id: feedbackOp._id },
                {
                  $setOnInsert: { ...feedbackOp, createdAt: ts, updatedAt: ts },
                },
                { upsert: true },
              );
              await modulesCol.updateOne(
                { _id: "mod-content" },
                { $set: { _feedbackOpAdded: true } },
              );
            }
          }
          // One-time upgrade adding Góp ý & Phản ánh (/feedback) under COMMUNICATION
          const commMod =
            (await modulesCol.findOne({ code: "COMMUNICATION" })) ||
            (await modulesCol.findOne({ code: "SYSTEM_PROFILE" }));
          if (commMod && !commMod._userFeedbackOpAdded) {
            const userFeedbackOp = DEFAULT_OPERATIONS.find(
              (o) => o._id === "op-user-feedback",
            );
            if (userFeedbackOp) {
              const ts = new Date(now());
              await opsCol.updateOne(
                { _id: userFeedbackOp._id },
                {
                  $setOnInsert: {
                    ...userFeedbackOp,
                    moduleId: String(commMod._id),
                    createdAt: ts,
                    updatedAt: ts,
                  },
                },
                { upsert: true },
              );
              await modulesCol.updateOne(
                { _id: commMod._id },
                { $set: { _userFeedbackOpAdded: true } },
              );
            }
          }
          // One-time upgrade adding Lớp học & Giao bài (/admin/classes + /assignments)
          const classesMod = await modulesCol.findOne({ code: "CLASSES" });
          if (!classesMod) {
            const ts = new Date(now());
            const defaultClassesMod = DEFAULT_MODULES.find(
              (m) => m._id === "mod-classes",
            );
            if (defaultClassesMod) {
              await modulesCol.updateOne(
                { _id: defaultClassesMod._id },
                {
                  $setOnInsert: {
                    ...defaultClassesMod,
                    createdAt: ts,
                    updatedAt: ts,
                  },
                },
                { upsert: true },
              );
            }
            for (const opId of ["op-classes-list", "op-classes-assign"]) {
              const op = DEFAULT_OPERATIONS.find((o) => o._id === opId);
              if (op) {
                await opsCol.updateOne(
                  { _id: op._id },
                  { $setOnInsert: { ...op, createdAt: ts, updatedAt: ts } },
                  { upsert: true },
                );
              }
            }
          }
          // One-time upgrade adding Nhật ký hoạt động (/admin/activity)
          const accessMod = await modulesCol.findOne({ code: "USERS_ACCESS" });
          if (accessMod && !accessMod._activityOpAdded) {
            const ts = new Date(now());
            const activityOp = DEFAULT_OPERATIONS.find(
              (o) => o._id === "op-users-activity",
            );
            await opsCol.updateOne(
              { _id: activityOp._id },
              {
                $setOnInsert: {
                  ...activityOp,
                  moduleId: String(accessMod._id),
                  createdAt: ts,
                  updatedAt: ts,
                },
              },
              { upsert: true },
            );
            await modulesCol.updateOne(
              { _id: accessMod._id },
              { $set: { _activityOpAdded: true } },
            );
          }
          const learnMod = await modulesCol.findOne({ code: "LEARNING" });
          if (learnMod && !learnMod._assignmentsOpAdded) {
            const assignOp = DEFAULT_OPERATIONS.find(
              (o) => o._id === "op-learning-assignments",
            );
            if (assignOp) {
              const ts = new Date(now());
              await opsCol.updateOne(
                { _id: assignOp._id },
                {
                  $setOnInsert: {
                    ...assignOp,
                    moduleId: String(learnMod._id),
                    createdAt: ts,
                    updatedAt: ts,
                  },
                },
                { upsert: true },
              );
              await modulesCol.updateOne(
                { _id: learnMod._id },
                { $set: { _assignmentsOpAdded: true } },
              );
            }
          }
        }
      })().catch((err) => {
        seedPromise = null;
        throw err;
      });
    }
    return seedPromise;
  }

  async function initialize() {
    await Promise.all([
      modulesCol.createIndex({ order: 1 }),
      opsCol.createIndex({ moduleId: 1, order: 1 }),
    ]);
    await ensureSeeded();
  }

  async function listModules(body = {}, roles = []) {
    await ensureSeeded();
    const [allMods, allOps] = await Promise.all([
      modulesCol.find({}).toArray(),
      opsCol.find({}).toArray(),
    ]);

    const search = foldText(body.search || "");
    const isShowFilter =
      body.isShow === true || body.isShow === false ? body.isShow : null;

    const opsByMod = new Map();
    for (const op of allOps) {
      const list = opsByMod.get(op.moduleId) || [];
      list.push(op);
      opsByMod.set(op.moduleId, list);
    }

    const mapped = allMods
      .map((m) => {
        const childOps = (opsByMod.get(m._id) || []).sort(
          (a, b) => (a.order ?? 1) - (b.order ?? 1),
        );
        const permSet = new Set(
          childOps.map((o) => o.permissionCode).filter(Boolean),
        );
        const matchingRoles = roles
          .filter(
            (r) =>
              r.active !== false &&
              (r.permissions || []).some((p) => permSet.has(p)),
          )
          .map((r) => ({ code: r.code, name: r.name }));
        return {
          id: String(m._id),
          code: m.code,
          name: m.name,
          nameRu: m.nameRu || m.name,
          icon: m.icon || "layers",
          order: m.order ?? 1,
          isShow: m.isShow !== false,
          link: m.link || "",
          classCss: m.classCss || "",
          operationCount: childOps.length,
          roles: matchingRoles,
        };
      })
      .sort(
        (a, b) =>
          (a.order ?? 1) - (b.order ?? 1) || a.name.localeCompare(b.name, "vi"),
      );

    const summary = {
      total: mapped.length,
      visible: mapped.filter((m) => m.isShow).length,
      hidden: mapped.filter((m) => !m.isShow).length,
    };

    const filtered = mapped.filter((m) => {
      if (isShowFilter !== null && m.isShow !== isShowFilter) return false;
      if (search) {
        const hay = foldText(`${m.code} ${m.name} ${m.nameRu} ${m.link}`);
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return { rows: filtered, total: filtered.length, summary };
  }

  async function manageModule(body = {}) {
    await ensureSeeded();
    const action = body.action || "list";

    if (action === "create") {
      const code = validCode(body.code, "Mã module");
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name || name.length > 120) {
        throw fail("Tên module cần 1–120 ký tự.");
      }
      const existing = await modulesCol.findOne({ code });
      if (existing) throw fail("Mã module đã tồn tại.", 409);

      const nameRu =
        typeof body.nameRu === "string" && body.nameRu.trim()
          ? body.nameRu.trim().slice(0, 120)
          : name;
      const icon = MODULE_ICONS.includes(body.icon) ? body.icon : "layers";
      const order = validOrder(body.order, 10);
      const isShow = body.isShow !== false;
      const link = validUrl(body.link);
      const _id = `mod-${randomUUID().slice(0, 10)}`;
      const ts = new Date(now());

      const doc = {
        _id,
        code,
        name,
        nameRu,
        icon,
        order,
        isShow,
        link,
        classCss: "",
        createdAt: ts,
        updatedAt: ts,
      };
      await modulesCol.insertOne(doc);
      return {
        saved: true,
        module: {
          id: _id,
          code,
          name,
          nameRu,
          icon,
          order,
          isShow,
          link,
          operationCount: 0,
        },
      };
    }

    if (action === "update") {
      const id = String(body.id || "");
      const current = await modulesCol.findOne({ _id: id });
      if (!current) throw fail("Không tìm thấy module.", 404);

      const update = { updatedAt: new Date(now()) };
      if (body.code !== undefined) {
        const code = validCode(body.code, "Mã module");
        const dup = await modulesCol.findOne({ code });
        if (dup && String(dup._id) !== id) {
          throw fail("Mã module đã tồn tại.", 409);
        }
        update.code = code;
      }
      if (body.name !== undefined) {
        const name = typeof body.name === "string" ? body.name.trim() : "";
        if (!name || name.length > 120) {
          throw fail("Tên module cần 1–120 ký tự.");
        }
        update.name = name;
      }
      if (body.nameRu !== undefined) {
        update.nameRu =
          typeof body.nameRu === "string" && body.nameRu.trim()
            ? body.nameRu.trim().slice(0, 120)
            : update.name || current.name;
      }
      if (body.icon !== undefined) {
        update.icon = MODULE_ICONS.includes(body.icon) ? body.icon : "layers";
      }
      if (body.order !== undefined) {
        update.order = validOrder(body.order, current.order ?? 1);
      }
      if (body.isShow !== undefined) {
        update.isShow = Boolean(body.isShow);
      }
      if (body.link !== undefined) {
        update.link = validUrl(body.link);
      }

      await modulesCol.updateOne({ _id: id }, { $set: update });
      return { saved: true };
    }

    if (action === "toggle") {
      const id = String(body.id || "");
      const current = await modulesCol.findOne({ _id: id });
      if (!current) throw fail("Không tìm thấy module.", 404);
      const nextShow = !(current.isShow !== false);
      await modulesCol.updateOne(
        { _id: id },
        { $set: { isShow: nextShow, updatedAt: new Date(now()) } },
      );
      return { saved: true, isShow: nextShow, name: current.name };
    }

    if (action === "delete") {
      const id = String(body.id || "");
      const current = await modulesCol.findOne({ _id: id });
      if (!current) throw fail("Không tìm thấy module.", 404);
      const childCount = await opsCol.countDocuments({ moduleId: id });
      if (childCount > 0) {
        throw fail(
          `Module "${current.name}" đang có ${childCount} chức năng. Hãy xóa hoặc chuyển các chức năng trước.`,
          409,
        );
      }
      await modulesCol.deleteOne({ _id: id });
      return { deleted: true, name: current.name };
    }

    throw fail("Thao tác module không hợp lệ.");
  }

  async function listOperations(body = {}) {
    await ensureSeeded();
    const [allMods, allOps] = await Promise.all([
      modulesCol.find({}).toArray(),
      opsCol.find({}).toArray(),
    ]);
    const modMap = new Map(allMods.map((m) => [String(m._id), m]));
    const moduleId = body.moduleId ? String(body.moduleId) : "";
    const search = foldText(body.search || "");
    const isShowFilter =
      body.isShow === true || body.isShow === false ? body.isShow : null;

    const mapped = allOps
      .map((op) => {
        const mod = modMap.get(String(op.moduleId));
        return {
          id: String(op._id),
          moduleId: String(op.moduleId),
          moduleCode: mod?.code || "",
          moduleName: mod?.name || "—",
          moduleOrder: mod?.order ?? 999,
          code: op.code,
          name: op.name,
          nameRu: op.nameRu || op.name,
          permissionCode: op.permissionCode || "",
          url: op.url || "",
          order: op.order ?? 1,
          isShow: op.isShow !== false,
        };
      })
      .sort(
        (a, b) =>
          a.moduleOrder - b.moduleOrder ||
          (a.order ?? 1) - (b.order ?? 1) ||
          a.name.localeCompare(b.name, "vi"),
      );

    const summary = {
      total: mapped.length,
      visible: mapped.filter((o) => o.isShow).length,
      hidden: mapped.filter((o) => !o.isShow).length,
    };

    const filtered = mapped.filter((op) => {
      if (moduleId && op.moduleId !== moduleId) return false;
      if (isShowFilter !== null && op.isShow !== isShowFilter) return false;
      if (search) {
        const hay = foldText(
          `${op.code} ${op.name} ${op.nameRu} ${op.url} ${op.permissionCode} ${op.moduleName}`,
        );
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return {
      rows: filtered,
      total: filtered.length,
      summary,
      modules: allMods
        .map((m) => ({
          id: String(m._id),
          code: m.code,
          name: m.name,
          order: m.order ?? 1,
        }))
        .sort((a, b) => a.order - b.order),
    };
  }

  async function manageOperation(body = {}) {
    await ensureSeeded();
    const action = body.action || "list";

    if (action === "create") {
      const moduleId = String(body.moduleId || "");
      const mod = await modulesCol.findOne({ _id: moduleId });
      if (!mod) throw fail("Không tìm thấy module cha.", 404);

      const code = validCode(body.code, "Mã chức năng");
      const dup = await opsCol.findOne({ code });
      if (dup) throw fail("Mã chức năng đã tồn tại.", 409);

      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name || name.length > 120) {
        throw fail("Tên chức năng cần 1–120 ký tự.");
      }
      const nameRu =
        typeof body.nameRu === "string" && body.nameRu.trim()
          ? body.nameRu.trim().slice(0, 120)
          : name;
      const permissionCode =
        typeof body.permissionCode === "string"
          ? body.permissionCode.trim()
          : "";
      if (permissionCode && !allPermissions.includes(permissionCode)) {
        throw fail("Mã quyền gắn kết không hợp lệ.");
      }
      const url = validUrl(body.url);
      if (!url) throw fail("Chức năng cần có đường dẫn (URL).");
      const order = validOrder(body.order, 1);
      const isShow = body.isShow !== false;
      const _id = `op-${randomUUID().slice(0, 10)}`;
      const ts = new Date(now());

      await opsCol.insertOne({
        _id,
        moduleId,
        code,
        name,
        nameRu,
        permissionCode,
        url,
        order,
        isShow,
        createdAt: ts,
        updatedAt: ts,
      });
      return {
        saved: true,
        operation: {
          id: _id,
          moduleId,
          code,
          name,
          nameRu,
          permissionCode,
          url,
          order,
          isShow,
        },
      };
    }

    if (action === "update") {
      const id = String(body.id || "");
      const current = await opsCol.findOne({ _id: id });
      if (!current) throw fail("Không tìm thấy chức năng.", 404);

      const update = { updatedAt: new Date(now()) };
      if (body.moduleId !== undefined) {
        const modId = String(body.moduleId);
        const mod = await modulesCol.findOne({ _id: modId });
        if (!mod) throw fail("Không tìm thấy module cha.", 404);
        update.moduleId = modId;
      }
      if (body.code !== undefined) {
        const code = validCode(body.code, "Mã chức năng");
        const dup = await opsCol.findOne({ code });
        if (dup && String(dup._id) !== id) {
          throw fail("Mã chức năng đã tồn tại.", 409);
        }
        update.code = code;
      }
      if (body.name !== undefined) {
        const name = typeof body.name === "string" ? body.name.trim() : "";
        if (!name || name.length > 120) {
          throw fail("Tên chức năng cần 1–120 ký tự.");
        }
        update.name = name;
      }
      if (body.nameRu !== undefined) {
        update.nameRu =
          typeof body.nameRu === "string" && body.nameRu.trim()
            ? body.nameRu.trim().slice(0, 120)
            : update.name || current.name;
      }
      if (body.permissionCode !== undefined) {
        const pc =
          typeof body.permissionCode === "string"
            ? body.permissionCode.trim()
            : "";
        if (pc && !allPermissions.includes(pc)) {
          throw fail("Mã quyền gắn kết không hợp lệ.");
        }
        update.permissionCode = pc;
      }
      if (body.url !== undefined) {
        const url = validUrl(body.url);
        if (!url) throw fail("Chức năng cần có đường dẫn (URL).");
        update.url = url;
      }
      if (body.order !== undefined) {
        update.order = validOrder(body.order, current.order ?? 1);
      }
      if (body.isShow !== undefined) {
        update.isShow = Boolean(body.isShow);
      }

      await opsCol.updateOne({ _id: id }, { $set: update });
      return { saved: true };
    }

    if (action === "toggle") {
      const id = String(body.id || "");
      const current = await opsCol.findOne({ _id: id });
      if (!current) throw fail("Không tìm thấy chức năng.", 404);
      const nextShow = !(current.isShow !== false);
      await opsCol.updateOne(
        { _id: id },
        { $set: { isShow: nextShow, updatedAt: new Date(now()) } },
      );
      return { saved: true, isShow: nextShow, name: current.name };
    }

    if (action === "delete") {
      const id = String(body.id || "");
      const current = await opsCol.findOne({ _id: id });
      if (!current) throw fail("Không tìm thấy chức năng.", 404);
      await opsCol.deleteOne({ _id: id });
      return { deleted: true, name: current.name };
    }

    throw fail("Thao tác chức năng không hợp lệ.");
  }

  async function getMenuForUser(user) {
    await ensureSeeded();
    const [allMods, allOps] = await Promise.all([
      modulesCol.find({}).toArray(),
      opsCol.find({}).toArray(),
    ]);

    const visibleOps = allOps
      .filter((op) => op.isShow !== false)
      .sort(
        (a, b) =>
          (a.order ?? 1) - (b.order ?? 1) ||
          (a.name || "").localeCompare(b.name || "", "vi"),
      );

    const canStudyMenu = canUseStudyRoutes(user);
    const modById = new Map(allMods.map((m) => [String(m._id), m]));

    const opsByMod = new Map();
    for (const op of visibleOps) {
      const parentMod = modById.get(String(op.moduleId));
      const isLearningItem =
        parentMod?.code === "LEARNING" || parentMod?.code === "TEACHING";
      if (isLearningItem && !canStudyMenu) continue;
      if (
        user?.isAdmin &&
        /^\/(portal|assignments|practice|library|history|guide|feedback)/.test(
          op.url || "",
        )
      ) {
        continue;
      }
      if (
        isTeacherUser(user) &&
        /^\/admin\/(users|roles|modules|operations|activity)/.test(op.url || "")
      ) {
        continue;
      }
      const allowed =
        !op.permissionCode || hasPermissions(user, [op.permissionCode]);
      if (!allowed) continue;
      const list = opsByMod.get(String(op.moduleId)) || [];
      list.push({
        id: String(op._id),
        code: op.code,
        name: op.name,
        nameRu: op.nameRu || op.name,
        permissionCode: op.permissionCode || "",
        url: op.url || "",
        order: op.order ?? 1,
      });
      opsByMod.set(String(op.moduleId), list);
    }

    const menuModules = allMods
      .filter((m) => m.isShow !== false)
      .sort(
        (a, b) =>
          (a.order ?? 1) - (b.order ?? 1) ||
          (a.name || "").localeCompare(b.name || "", "vi"),
      )
      .map((m) => ({
        id: String(m._id),
        code: m.code,
        name: m.name,
        nameRu: m.nameRu || m.name,
        icon: m.icon || "layers",
        order: m.order ?? 1,
        link: m.link || "",
        operations: opsByMod.get(String(m._id)) || [],
      }))
      .filter((m) => m.operations.length > 0);

    return { modules: menuModules };
  }

  return {
    initialize,
    ensureSeeded,
    listModules,
    manageModule,
    listOperations,
    manageOperation,
    getMenuForUser,
  };
}
