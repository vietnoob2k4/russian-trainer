"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import {
  ADMIN_ROLE,
  covers,
  modules,
  normalizePermissions,
  roleName,
} from "@/lib/shared/permissions";

const toggled = (list, value) =>
  list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];

/** Checkboxes for the roles of one account. */
export function RolePicker({ roles, value, onChange, disabled }) {
  const { lang, user } = useTrainer();
  return (
    <fieldset className="role-picker" disabled={disabled}>
      <legend>{pick(lang, "Vai trò", "Роли")}</legend>
      {roles.map((role) => (
        <label key={role.code}>
          <input
            type="checkbox"
            checked={value.includes(role.code)}
            disabled={
              !covers(user, {
                isAdmin: role.code === ADMIN_ROLE,
                permissions: role.permissions,
              })
            }
            onChange={() => onChange(toggled(value, role.code))}
          />
          <span>
            {roleName(role, lang)}
            {!role.active && ` (${pick(lang, "đang tắt", "отключена")})`}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** The operations of every module, ticked where the role holds them. */
function PermissionMatrix({ value, onChange, readOnly }) {
  const { lang, can } = useTrainer();
  const ru = lang === "ru" ? 1 : 0;
  function toggle(module, code) {
    const next = toggled(value, code);
    // Without `view` the module's section cannot be opened, so the rest of its
    // operations go with it.
    onChange(
      code === module.view && !next.includes(code)
        ? next.filter((c) => !module.operations.some(([own]) => own === c))
        : normalizePermissions(next),
    );
  }
  return (
    <div className="permission-matrix">
      {modules.map((module) => (
        <fieldset key={module.code} disabled={readOnly}>
          <legend>{module.name[ru]}</legend>
          {module.operations.map(([code, ...label]) => (
            <label key={code}>
              <input
                type="checkbox"
                checked={value.includes(code)}
                disabled={!can(code)}
                onChange={() => toggle(module, code)}
              />
              <span>{label[ru]}</span>
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

function RoleRow({ role, mutate, busy }) {
  const { lang, user, can } = useTrainer();
  const [name, setName] = useState(role.name);
  const [permissions, setPermissions] = useState(role.permissions);
  const label = roleName(role, lang);
  const isAdminRole = role.code === ADMIN_ROLE;
  const editable =
    can("ROLE_MANAGE") &&
    !isAdminRole &&
    covers(user, { isAdmin: false, permissions: role.permissions });
  const changed =
    name !== role.name || permissions.join() !== role.permissions.join();
  const save = (patch, message) =>
    mutate(
      "roles",
      {
        action: "update",
        code: role.code,
        name: role.name,
        active: role.active,
        permissions: role.permissions,
        ...patch,
      },
      message,
    );
  return (
    <article className="admin-item">
      <h3>
        {label}{" "}
        {role.builtIn && (
          <span className="badge">{pick(lang, "Có sẵn", "Встроенная")}</span>
        )}
        {!role.active && (
          <span className="badge">{pick(lang, "Đang tắt", "Отключена")}</span>
        )}
      </h3>
      <p className="tiny">
        {pick(
          lang,
          `${role.userCount} tài khoản · ${role.permissions.length} quyền`,
          `Аккаунтов: ${role.userCount} · Прав: ${role.permissions.length}`,
        )}
        {isAdminRole &&
          ` · ${pick(lang, "Luôn có toàn quyền", "Всегда полный доступ")}`}
      </p>
      <details>
        <summary>
          {editable
            ? pick(lang, "Sửa quyền", "Изменить права")
            : pick(lang, "Xem quyền", "Показать права")}
        </summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(
              { name, permissions },
              pick(
                lang,
                `Đã lưu vai trò ${name}. Quyền mới có hiệu lực ngay.`,
                `Роль «${name}» сохранена. Права действуют сразу.`,
              ),
            );
          }}
        >
          {!role.builtIn && editable && (
            <div className="admin-actions">
              <label className="admin-grow">
                {pick(lang, "Tên vai trò", "Название роли")}
                <input
                  value={name}
                  required
                  maxLength={60}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            </div>
          )}
          <PermissionMatrix
            value={permissions}
            onChange={setPermissions}
            readOnly={!editable || busy}
          />
          {editable && (
            <div className="admin-actions">
              <button className="primary" disabled={busy || !changed}>
                {pick(lang, "Lưu quyền", "Сохранить права")}
              </button>
              {!role.builtIn && (
                <>
                  <button
                    className="secondary"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      save(
                        { active: !role.active },
                        role.active
                          ? pick(lang, "Đã tắt vai trò.", "Роль отключена.")
                          : pick(lang, "Đã bật vai trò.", "Роль включена."),
                      )
                    }
                  >
                    {role.active
                      ? pick(lang, "Tắt vai trò", "Отключить")
                      : pick(lang, "Bật vai trò", "Включить")}
                  </button>
                  <button
                    className="secondary"
                    type="button"
                    disabled={busy || role.userCount > 0}
                    onClick={() => {
                      if (
                        window.confirm(
                          pick(
                            lang,
                            `Xóa vai trò ${role.name}?`,
                            `Удалить роль «${role.name}»?`,
                          ),
                        )
                      )
                        mutate(
                          "roles",
                          { action: "delete", code: role.code },
                          pick(lang, "Đã xóa vai trò.", "Роль удалена."),
                        );
                    }}
                  >
                    {pick(lang, "Xóa", "Удалить")}
                  </button>
                </>
              )}
            </div>
          )}
        </form>
      </details>
    </article>
  );
}

export function RolePanel({ roles, mutate, busy }) {
  const { lang, can } = useTrainer();
  const [name, setName] = useState("");
  const [permissions, setPermissions] = useState([]);
  return (
    <>
      {can("ROLE_MANAGE") && (
        <section className="panel admin-item">
          <h2>{pick(lang, "Thêm vai trò", "Добавить роль")}</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await mutate(
                  "roles",
                  { action: "create", name, permissions },
                  pick(lang, "Đã tạo vai trò.", "Роль создана."),
                )
              ) {
                setName("");
                setPermissions([]);
              }
            }}
          >
            <div className="admin-actions">
              <label className="admin-grow">
                {pick(lang, "Tên vai trò", "Название роли")}
                <input
                  value={name}
                  required
                  maxLength={60}
                  placeholder={pick(
                    lang,
                    "Ví dụ: Biên tập viên",
                    "Например: Редактор",
                  )}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            </div>
            <PermissionMatrix
              value={permissions}
              onChange={setPermissions}
              readOnly={busy}
            />
            <div className="admin-actions">
              <button className="primary" disabled={busy}>
                {pick(lang, "Tạo vai trò", "Создать роль")}
              </button>
            </div>
          </form>
          <p className="tiny">
            {pick(
              lang,
              "Một tài khoản có thể giữ nhiều vai trò, quyền được cộng dồn. Bạn chỉ cấp được những quyền mà mình đang có.",
              "У аккаунта может быть несколько ролей, их права складываются. Выдать можно только те права, которые есть у вас.",
            )}
          </p>
        </section>
      )}
      <div className="panel">
        {roles.map((role) => (
          <RoleRow
            key={`${role.code}-${role.name}-${role.active}-${role.permissions.join()}`}
            role={role}
            mutate={mutate}
            busy={busy}
          />
        ))}
      </div>
    </>
  );
}
