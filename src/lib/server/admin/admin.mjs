import { createHash } from "node:crypto";
import { exerciseTypes } from "../../shared/exercise-types.js";
import { hasPermissions } from "../../shared/permissions.js";
import { createBlogStore } from "../blog/blog-store.mjs";

const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
const ownerOf = (id) =>
  createHash("sha256")
    .update(JSON.stringify(`app-user:${id}`))
    .digest("hex");
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
function offsetOf(body) {
  const offset = body.offset ?? 0;
  if (!Number.isInteger(offset) || offset < 0 || offset > 1000000)
    throw fail("Trang không hợp lệ.");
  return offset;
}
function searchOf(body) {
  const value = body.search ?? "";
  if (typeof value !== "string" || value.length > 120)
    throw fail("Từ khóa tối đa 120 ký tự.");
  return value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function idOf(body) {
  if (typeof body.id !== "string" || !/^[a-zA-Z0-9_-]{1,90}$/.test(body.id))
    throw fail("Mã dữ liệu không hợp lệ.");
  return body.id;
}
const pageOf = async (collection, query, body, projection) => {
  const offset = offsetOf(body);
  const [rows, total] = await Promise.all([
    collection
      .find(query, { projection })
      .sort({ createdAt: -1, completedAt: -1, _id: 1 })
      .skip(offset)
      .limit(20)
      .toArray(),
    collection.countDocuments(query),
  ]);
  return { rows, total, hasMore: offset + rows.length < total };
};
export function createAdminStore(db) {
  const exams = db.collection("exams"),
    questions = db.collection("questions"),
    attempts = db.collection("attempts"),
    blogStore = createBlogStore(db);
  return {
    async overview() {
      const [
        examCount,
        archivedCount,
        questionCount,
        attemptCount,
        assetCount,
        gradeCount,
        blogCount,
      ] = await Promise.all([
        exams.countDocuments({ version: 1, archived: { $ne: true } }),
        exams.countDocuments({ version: 1, archived: true }),
        questions.countDocuments({}),
        attempts.countDocuments({}),
        db.collection("assets").countDocuments({}),
        db.collection("grades").countDocuments({}),
        blogStore.countDocuments({ published: { $ne: false } }),
      ]);
      return {
        examCount,
        archivedCount,
        questionCount,
        attemptCount,
        assetCount,
        gradeCount,
        blogCount,
      };
    },
    async exams(body) {
      const action = body.action || "list";
      if (action === "update") {
        const id = idOf(body);
        const update = {};
        if (body.title !== undefined) {
          if (
            typeof body.title !== "string" ||
            !body.title.trim() ||
            body.title.length > 160
          )
            throw fail("Tên đề cần 1–160 ký tự.");
          update.title = body.title.trim();
        }
        if (body.archived !== undefined) {
          if (typeof body.archived !== "boolean")
            throw fail("Trạng thái đề không hợp lệ.");
          update.archived = body.archived;
        }
        if (!Object.keys(update).length)
          throw fail("Chưa chọn thông tin cần cập nhật.");
        const result = await exams.updateOne(
          { _id: id, version: 1 },
          { $set: { ...update, updatedAt: new Date() } },
        );
        if (!result.matchedCount) throw fail("Không tìm thấy đề.", 404);
        return { saved: true };
      }
      if (action === "detail") {
        const exam = await exams.findOne({ _id: idOf(body), version: 1 });
        if (!exam) throw fail("Không tìm thấy đề.", 404);
        const docs = await questions
          .find({ _id: { $in: exam.questionIds || [] } })
          .toArray();
        const found = new Map(docs.map((q) => [q._id, q.content]));
        return {
          exam: {
            id: exam._id,
            title: exam.title || `${exam.topic} · ${exam.level}`,
            level: exam.level,
            count: exam.count,
            questions: (exam.questionIds || []).map((id) => ({
              id,
              ...found.get(id),
              missing: !found.has(id),
            })),
          },
        };
      }
      if (action !== "list") throw fail("Thao tác đề không hợp lệ.");
      const query = { version: 1 };
      if (![undefined, "all", "active", "archived"].includes(body.state))
        throw fail("Bộ lọc đề không hợp lệ.");
      if (body.state === "active") query.archived = { $ne: true };
      if (body.state === "archived") query.archived = true;
      if (body.level) {
        if (!["A1", "A2", "B1", "B2", "C1", "C2"].includes(body.level))
          throw fail("Trình độ không hợp lệ.");
        query.level = body.level;
      }
      const search = searchOf(body);
      if (search)
        query.$or = [
          { title: { $regex: search, $options: "i" } },
          { topic: { $regex: search, $options: "i" } },
        ];
      const page = await pageOf(exams, query, body, {
        questions: 0,
        questionIds: 0,
      });
      return {
        ...page,
        rows: page.rows.map(
          ({
            _id,
            title,
            topic,
            level,
            count,
            createdAt,
            archived,
            origin,
          }) => ({
            id: String(_id),
            title: title || `${topic} · ${level}`,
            level,
            count,
            createdAt,
            archived: !!archived,
            origin: origin || "ai",
          }),
        ),
      };
    },
    async questions(body) {
      const query = {};
      if (body.type) {
        if (!Object.hasOwn(exerciseTypes, body.type))
          throw fail("Loại câu hỏi không hợp lệ.");
        query["content.type"] = body.type;
      }
      const search = searchOf(body);
      if (search)
        query.$or = [
          { "content.prompt": { $regex: search, $options: "i" } },
          { "content.context": { $regex: search, $options: "i" } },
        ];
      const page = await pageOf(questions, query, body);
      return {
        ...page,
        rows: page.rows.map(({ _id, content, createdAt }) => ({
          id: _id,
          ...content,
          createdAt,
        })),
      };
    },
    async attempts(body, users) {
      const owners = new Map(users.map((u) => [ownerOf(u.id), u.username]));
      if (body.action === "detail") {
        const record = await attempts.findOne({ _id: idOf(body) });
        if (!record) throw fail("Không tìm thấy bài làm.", 404);
        return {
          record: {
            id: record._id,
            username: owners.get(record.owner) || "Dữ liệu cũ",
            exam: record.exam,
            answers: record.answers,
            result: record.result,
            date: record.completedAt,
            seconds: record.seconds,
          },
        };
      }
      if (body.action && body.action !== "list")
        throw fail("Thao tác bài làm không hợp lệ.");
      const query = {};
      if (body.userId) {
        if (!users.some((u) => u.id === body.userId))
          throw fail("Không tìm thấy tài khoản.", 404);
        query.owner = ownerOf(body.userId);
      }
      const page = await pageOf(attempts, query, body, {
        "exam.questions": 0,
        answers: 0,
        "result.items": 0,
      });
      return {
        ...page,
        rows: page.rows.map((r) => ({
          id: r._id,
          username: owners.get(r.owner) || "Dữ liệu cũ",
          title: r.exam.title,
          level: r.exam.level,
          sessionMode: r.exam.sessionMode,
          count: r.count,
          score: r.result.score,
          date: r.completedAt,
          seconds: r.seconds,
        })),
      };
    },
    async blog(body, env = {}) {
      const action = body.action || "list";
      if (action === "seed") return blogStore.upsertSeed();
      if (action === "generate")
        return { post: await blogStore.generatePostWithAi(env, body) };
      if (action === "create")
        return { post: await blogStore.createPost(body) };
      if (action === "update")
        return { post: await blogStore.updatePost(idOf(body), body) };
      if (action === "delete") return blogStore.deletePost(idOf(body));
      if (action === "detail") {
        const post = await blogStore.getBySlug(idOf(body), {
          includeUnpublished: true,
        });
        if (!post) throw fail("Không tìm thấy bài viết.", 404);
        return { post };
      }
      if (action !== "list") throw fail("Thao tác bài viết không hợp lệ.");
      return blogStore.listAdmin({
        search: body.search,
        category: body.category,
        state: body.state,
        offset: offsetOf(body),
      });
    },
  };
}

// Operation codes needed by each action; an action that is not listed does not
// exist. Account and role actions are checked again inside the account store,
// against the rights the acting user holds at the moment of saving.
const ROUTES = {
  overview: { list: ["OVERVIEW_VIEW"] },
  users: {
    list: ["USER_VIEW"],
    create: ["USER_CREATE"],
    update: ["USER_UPDATE"],
    unlock: ["USER_UPDATE"],
    password: ["USER_PASSWORD"],
    recovery: ["USER_PASSWORD"],
    "dismiss-reset": ["USER_PASSWORD"],
  },
  roles: {
    list: ["ROLE_VIEW"],
    create: ["ROLE_MANAGE"],
    update: ["ROLE_MANAGE"],
    delete: ["ROLE_MANAGE"],
  },
  exams: {
    list: ["EXAM_VIEW"],
    detail: ["EXAM_VIEW"],
    update: ["EXAM_MANAGE"],
  },
  questions: { list: ["QUESTION_VIEW"] },
  attempts: { list: ["ATTEMPT_VIEW"], detail: ["ATTEMPT_VIEW"] },
  blog: {
    list: ["BLOG_VIEW"],
    detail: ["BLOG_VIEW"],
    create: ["BLOG_CREATE"],
    generate: ["BLOG_CREATE"],
    seed: ["BLOG_CREATE"],
    update: ["BLOG_UPDATE"],
    delete: ["BLOG_DELETE"],
  },
  settings: { list: ["SETTINGS_VIEW"] },
};

export async function handleAdmin(request, connection, user, env) {
  if (!user)
    return json(
      { error: "Hãy đăng nhập để tiếp tục.", code: "AUTH_REQUIRED" },
      401,
    );
  if (request.method !== "POST")
    return json({ error: "Phương thức không hỗ trợ." }, 405);
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      throw fail("Dữ liệu không hợp lệ.");
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw fail("Dữ liệu không hợp lệ.");
    const section = new URL(request.url).pathname.slice("/api/admin/".length);
    if (!Object.hasOwn(ROUTES, section))
      throw fail("Không tìm thấy chức năng quản trị.", 404);
    const action = body.action || "list";
    if (typeof action !== "string" || !Object.hasOwn(ROUTES[section], action))
      throw fail("Thao tác quản trị không hợp lệ.");
    if (!hasPermissions(user, ROUTES[section][action]))
      return json(
        {
          error: "Tài khoản của bạn chưa được cấp quyền này.",
          code: "FORBIDDEN",
        },
        403,
      );
    const { accounts } = connection;
    const users = await accounts.listUsers();
    switch (section) {
      case "overview":
        return json({
          ...(await connection.admin.overview()),
          userCount: users.length,
          activeUserCount: users.filter((u) => !u.disabled).length,
        });
      case "users":
        return json(
          action === "list"
            ? {
                users,
                roles: await accounts.listRoles(),
                resetRequests: hasPermissions(user, ["USER_PASSWORD"])
                  ? await accounts.listResetRequests()
                  : [],
              }
            : await accounts.manageUser(body, user),
        );
      case "roles":
        return json(
          action === "list"
            ? { roles: await accounts.listRoles() }
            : await accounts.manageRole(body, user),
        );
      case "exams":
        return json(await connection.admin.exams(body));
      case "questions":
        return json(await connection.admin.questions(body));
      case "attempts":
        return json({
          ...(await connection.admin.attempts(body, users)),
          // Names for the filter: this section does not require USER_VIEW.
          ...(action === "list"
            ? { users: users.map(({ id, username }) => ({ id, username })) }
            : {}),
        });
      case "blog":
        return json(await connection.admin.blog(body, env));
      case "settings":
        return json({
          dbConnected: true,
          aiConfigured: !!env.OPENAI_API_KEY,
          model: env.OPENAI_MODEL || "gpt-4.1-mini",
          sessionHours: 12,
        });
    }
  } catch (error) {
    return json(
      {
        error: error.status
          ? error.message
          : "Không đọc hoặc lưu được dữ liệu quản trị. Hãy thử lại.",
      },
      error.status || 503,
    );
  }
}
