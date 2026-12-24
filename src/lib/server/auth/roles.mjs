import {
  ADMIN_ROLE,
  TEACHER_RESTRICTED_PERMISSIONS,
  allPermissions,
  builtInRoles,
  isTeacherRoleCode,
  normalizePermissions,
} from "../../shared/permissions.js";

const fail = (message, status) => Object.assign(new Error(message), { status });
const MAX_ROLES = 30;
const sanitizeTeacherPermissions = (code, permissions) =>
  isTeacherRoleCode(code)
    ? permissions.filter((p) => !TEACHER_RESTRICTED_PERMISSIONS.includes(p))
    : permissions;

/** Every role of an installation; ones saved before roles existed get defaults. */
export function rolesOf(installation) {
  const stored = installation?.roles || [];
  const builtIn = Object.entries(builtInRoles).map(([code, role]) => ({
    code,
    name: role.name[0],
    builtIn: true,
    active: true,
    permissions:
      code === ADMIN_ROLE
        ? normalizePermissions(builtInRoles.admin.permissions)
        : normalizePermissions(
            sanitizeTeacherPermissions(
              code,
              stored.find((r) => r.code === code)?.permissions ??
                role.permissions,
            ),
          ),
  }));
  const custom = stored
    .filter((role) => !Object.hasOwn(builtInRoles, role.code))
    .map((role) => ({
      code: role.code,
      name: role.name,
      builtIn: false,
      active: role.active !== false,
      permissions: normalizePermissions(
        sanitizeTeacherPermissions(role.code, role.permissions || []),
      ),
    }));
  return [...builtIn, ...custom];
}

/** Role codes of a user, including users saved with `role` and `admin` only. */
export const roleCodesOf = (user) =>
  user.roles ??
  ((user.admin ?? user.role === "teacher") ? [ADMIN_ROLE] : [user.role]);

/** What a set of role codes amounts to. Inactive roles grant nothing. */
export function accessOf(installation, codes, { includeInactive } = {}) {
  const roles = rolesOf(installation).filter((r) => codes.includes(r.code));
  const effective = roles.filter((r) => includeInactive || r.active);
  return {
    roles: roles.map(({ code, name }) => ({ code, name })),
    isAdmin: codes.includes(ADMIN_ROLE),
    permissions: normalizePermissions(effective.flatMap((r) => r.permissions)),
  };
}

/** Fields to store on a user; `role`/`admin` keep older app versions working. */
export const roleFields = (codes) => ({
  roles: codes,
  role:
    codes.includes(ADMIN_ROLE) || codes.includes("teacher")
      ? "teacher"
      : "student",
  admin: codes.includes(ADMIN_ROLE),
});

export function parseRoleCodes(body, installation) {
  const codes = body.roles ?? [body.role];
  const known = new Set(rolesOf(installation).map((role) => role.code));
  if (
    !Array.isArray(codes) ||
    !codes.length ||
    codes.length > MAX_ROLES ||
    !codes.every((code) => typeof code === "string" && known.has(code))
  )
    throw fail("Vai trò không hợp lệ.", 400);
  return [...new Set(codes)];
}

function parseName(value) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 60) throw fail("Tên vai trò cần 1–60 ký tự.", 400);
  return name;
}

function parsePermissions(value) {
  if (
    !Array.isArray(value) ||
    !value.every((code) => allPermissions.includes(code))
  )
    throw fail("Danh sách quyền không hợp lệ.", 400);
  return normalizePermissions(value);
}

function newCode(name, roles) {
  const base =
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "role";
  let code = base;
  for (let i = 2; roles.some((role) => role.code === code); i++)
    code = `${base}-${i}`;
  return code;
}

/**
 * Applies one create/update/delete to `installation.roles`. `assertCovers`
 * throws unless the acting user holds the given permissions themselves, so
 * nobody can build or edit a role stronger than their own.
 */
export function applyRoleChange(installation, body, assertCovers) {
  const roles = rolesOf(installation);
  const sameName = (name, code) =>
    roles.some(
      (role) =>
        role.code !== code && role.name.toLowerCase() === name.toLowerCase(),
    );
  if (body.action === "create") {
    if (roles.length >= MAX_ROLES)
      throw fail(`Ứng dụng hỗ trợ tối đa ${MAX_ROLES} vai trò.`, 409);
    const name = parseName(body.name);
    if (sameName(name)) throw fail("Tên vai trò đã tồn tại.", 409);
    const code = newCode(name, roles);
    const permissions = parsePermissions(body.permissions);
    assertCovers(permissions);
    if (
      (isTeacherRoleCode(code) ||
        /gi[aá]o\s*vi[eê]n|gi[aả]ng\s*vi[eê]n/i.test(name)) &&
      permissions.some((p) => TEACHER_RESTRICTED_PERMISSIONS.includes(p))
    ) {
      throw fail(
        "Vai trò giáo viên không được cấp quyền quản lý tài khoản và phân quyền.",
        400,
      );
    }
    const role = {
      code,
      name,
      active: true,
      permissions,
    };
    installation.roles = [...(installation.roles || []), role];
    return { role };
  }
  const current = roles.find((role) => role.code === body.code);
  if (!current) throw fail("Không tìm thấy vai trò.", 404);
  if (current.code === ADMIN_ROLE)
    throw fail("Vai trò quản trị viên luôn có toàn quyền.", 409);
  assertCovers(current.permissions);
  const others = (installation.roles || []).filter(
    (role) => role.code !== current.code,
  );
  if (body.action === "delete") {
    if (current.builtIn) throw fail("Không thể xóa vai trò có sẵn.", 409);
    if (installation.users.some((u) => roleCodesOf(u).includes(current.code)))
      throw fail("Vai trò đang được gán cho tài khoản, chưa thể xóa.", 409);
    installation.roles = others;
    return { deleted: true };
  }
  const permissions = parsePermissions(body.permissions);
  assertCovers(permissions);
  if (
    (isTeacherRoleCode(current.code) ||
      /gi[aá]o\s*vi[eê]n|gi[aả]ng\s*vi[eê]n/i.test(
        body.name || current.name,
      )) &&
    permissions.some((p) => TEACHER_RESTRICTED_PERMISSIONS.includes(p))
  ) {
    throw fail(
      "Vai trò giáo viên không được cấp quyền quản lý tài khoản và phân quyền.",
      400,
    );
  }
  let role = { code: current.code, permissions };
  if (!current.builtIn) {
    const name = parseName(body.name);
    if (sameName(name, current.code))
      throw fail("Tên vai trò đã tồn tại.", 409);
    if (typeof body.active !== "boolean")
      throw fail("Trạng thái vai trò không hợp lệ.", 400);
    role = { ...role, name, active: body.active };
  }
  installation.roles = [...others, role];
  return { role };
}
