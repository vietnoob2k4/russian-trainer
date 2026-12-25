import { randomUUID } from "node:crypto";
import {
  DEFAULT_MODULES,
  DEFAULT_OPERATIONS,
} from "../../shared/admin-menu.js";
import {
  adminSections,
  allPermissions,
  canUseStudyRoutes,
  hasPermissions,
  isTeacherUser,
} from "../../shared/permissions.js";
import { fold as foldText } from "../../shared/text-match.js";
import { fail } from "../http/errors.mjs";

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
          if (learnMod && !learnMod._mistakesOpAdded) {
            const mistakesOp = DEFAULT_OPERATIONS.find(
              (o) => o._id === "op-learning-mistakes",
            );
            if (mistakesOp) {
              const ts = new Date(now());
              await opsCol.updateOne(
                { _id: mistakesOp._id },
                {
                  $setOnInsert: {
                    ...mistakesOp,
                    moduleId: String(learnMod._id),
                    createdAt: ts,
                    updatedAt: ts,
                  },
                },
                { upsert: true },
              );
              await modulesCol.updateOne(
                { _id: learnMod._id },
                { $set: { _mistakesOpAdded: true } },
              );
            }
          }
          if (learnMod && !learnMod._vocabOpAdded) {
            const vocabOp = DEFAULT_OPERATIONS.find(
              (o) => o._id === "op-learning-vocab",
            );
            if (vocabOp) {
              const ts = new Date(now());
              await opsCol.updateOne(
                { _id: vocabOp._id },
                {
                  $setOnInsert: {
                    ...vocabOp,
                    moduleId: String(learnMod._id),
                    createdAt: ts,
                    updatedAt: ts,
                  },
                },
                { upsert: true },
              );
              await modulesCol.updateOne(
                { _id: learnMod._id },
                { $set: { _vocabOpAdded: true } },
              );
            }
          }
          // One-time upgrade adding Phase 4 menu items and normalizing LEARNING order
          const exMod = await modulesCol.findOne({ code: "EXERCISES" });
          const pubMod = await modulesCol.findOne({ code: "PUBLIC" });
          const markerMod = exMod || learnMod || commMod || pubMod;
          if (markerMod && !markerMod._phase4OpsAdded) {
            const ts = new Date(now());
            const additions = [
              ["op-exercises-import", exMod],
              ["op-exercises-audio", exMod],
              ["op-learning-drills", learnMod],
              ["op-notifications-list", commMod],
              ["op-blog-community", pubMod],
            ];
            for (const [opId, mod] of additions) {
              if (!mod) continue;
              const op = DEFAULT_OPERATIONS.find((o) => o._id === opId);
              if (!op) continue;
              await opsCol.updateOne(
                { _id: op._id },
                {
                  $setOnInsert: {
                    ...op,
                    moduleId: String(mod._id),
                    createdAt: ts,
                    updatedAt: ts,
                  },
                },
                { upsert: true },
              );
            }
            const orderFixes = [
              ["op-teaching-practice", 6],
              ["op-teaching-library", 7],
              ["op-teaching-history", 8],
              ["op-teaching-guide", 9],
              ["op-user-feedback", 3],
            ];
            for (const [opId, nextOrder] of orderFixes) {
              await opsCol.updateOne(
                { _id: opId },
                { $set: { order: nextOrder, updatedAt: ts } },
              );
            }
            await modulesCol.updateOne(
              { _id: markerMod._id },
              { $set: { _phase4OpsAdded: true } },
            );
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
