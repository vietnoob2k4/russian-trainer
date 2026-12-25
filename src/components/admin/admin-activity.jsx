"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { UserAvatarBadge } from "@/components/layout/user-menu";
import { formatDate } from "@/lib/client/constants";
import {
  activityDetail,
  activityGroups,
  activityName,
} from "@/lib/shared/activity";
import { pick } from "@/lib/shared/i18n";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";

const NO_DAYS = { from: "", to: "" };
const timeOf = (value, lang) =>
  new Date(value).toLocaleTimeString(lang === "ru" ? "ru-RU" : "vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
  });

/** One account at a glance: who it is and what the chosen days hold. */
function PersonCard({ person, summary, total, lang }) {
  return (
    <section className="admin-card activity-person">
      <div className="admin-detail-banner-left">
        <UserAvatarBadge profile={person} user={person} size="lg" />
        <div className="admin-detail-identity">
          <strong>{person.fullName || person.username}</strong>
          <div className="admin-detail-sub">
            <b>@{person.username}</b>
          </div>
        </div>
      </div>
      <dl className="activity-figures">
        {[
          [
            pick(lang, "Hoạt động gần nhất", "Последняя активность"),
            person.lastActiveAt
              ? formatDate(person.lastActiveAt, lang)
              : pick(lang, "Chưa có", "Нет данных"),
          ],
          [pick(lang, "Lần đăng nhập", "Входов"), summary.logins],
          [pick(lang, "Bài đã nộp", "Сдано тестов"), summary.submissions],
          [pick(lang, "Dòng nhật ký", "Записей"), total],
        ].map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AdminActivityScreen() {
  const { api, can, lang } = useTrainer();
  const router = useRouter();
  const userId = useSearchParams().get("user") || "";
  const allowed = can("USER_ACTIVITY");
  const [showSearch, setShowSearch] = useState(false);
  const [group, setGroup] = useState("all");
  const [days, setDays] = useState(NO_DAYS);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError("");
    try {
      const next = await api("/api/admin/activity", {
        action: "list",
        userId,
        group,
        ...days,
        offset: page * pageSize,
        limit: pageSize,
      });
      if (id === request.current) setData(next);
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [api, userId, group, days, page, pageSize]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  function choosePerson(id) {
    setPage(0);
    router.replace(
      id ? `/admin/activity?user=${encodeURIComponent(id)}` : "/admin/activity",
    );
  }
  function chooseDays(patch) {
    setPage(0);
    setDays((old) => ({ ...old, ...patch }));
  }

  async function download() {
    setExporting(true);
    setError("");
    try {
      const { csv, filename } = await api("/api/admin/activity", {
        action: "export",
        userId,
        group,
        ...days,
      });
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8;" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message);
    } finally {
      setExporting(false);
    }
  }

  if (!allowed)
    return (
      <section className="admin-card admin-empty-state">
        <h1>
          {pick(
            lang,
            "Không có quyền xem nhật ký hoạt động",
            "Нет доступа к журналу",
          )}
        </h1>
      </section>
    );

  const people = data?.users || [];
  const personOf = new Map(people.map((person) => [person.id, person]));
  const person = personOf.get(userId);
  const rows = data?.rows || [];
  const filtered = !!(userId || days.from || days.to || group !== "all");
  const first = page * pageSize;

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Nhật ký hoạt động", "Журнал действий")}
        badge={
          data
            ? `${data.groupCounts.all} ${pick(lang, "dòng", "записей")}`
            : null
        }
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearch}
          onToggle={() => setShowSearch((v) => !v)}
          activeCount={[userId, days.from, days.to].filter(Boolean).length}
          lang={lang}
        />
        <button
          type="button"
          className="admin-btn-primary"
          disabled={loading}
          onClick={load}
        >
          {pick(lang, "Làm mới", "Обновить")}
        </button>
      </AdminListBar>

      <AdminSearchCard
        open={showSearch}
        lang={lang}
        onSubmit={load}
        onReset={() => {
          setDays(NO_DAYS);
          setGroup("all");
          choosePerson("");
        }}
        extraActions={
          <button
            type="button"
            className="admin-btn-outline"
            disabled={!data?.total || exporting || loading}
            onClick={download}
          >
            {exporting
              ? pick(lang, "Đang xuất…", "Экспорт…")
              : pick(lang, "Xuất CSV", "Экспорт CSV")}
          </button>
        }
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Tài khoản", "Аккаунт")}</span>
          <select value={userId} onChange={(e) => choosePerson(e.target.value)}>
            <option value="">
              {pick(lang, "Tất cả tài khoản", "Все аккаунты")}
            </option>
            {[...people]
              .sort((a, b) => a.username.localeCompare(b.username, "vi"))
              .map((item) => (
                <option key={item.id} value={item.id}>
                  @{item.username}
                  {item.fullName ? ` · ${item.fullName}` : ""}
                </option>
              ))}
          </select>
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ ngày", "С даты")}</span>
          <input
            type="date"
            value={days.from}
            max={days.to || undefined}
            onChange={(e) => chooseDays({ from: e.target.value })}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Đến ngày", "По дату")}</span>
          <input
            type="date"
            value={days.to}
            min={days.from || undefined}
            onChange={(e) => chooseDays({ to: e.target.value })}
          />
        </label>
      </AdminSearchCard>

      {person && (
        <PersonCard
          person={person}
          summary={data.summary}
          total={data.groupCounts.all}
          lang={lang}
        />
      )}

      {error && (
        <div className="admin-alert is-error" role="alert">
          <span>{error}</span>
          <button type="button" className="admin-btn-link" onClick={load}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          <div
            className="admin-underline-tabs"
            role="tablist"
            aria-label={pick(lang, "Nhóm hoạt động", "Группы действий")}
          >
            {[
              ["all", ["Tất cả", "Все"]],
              ...Object.entries(activityGroups),
            ].map(([id, name]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={group === id}
                className={`admin-underline-tab${group === id ? " active" : ""}`}
                onClick={() => {
                  setGroup(id);
                  setPage(0);
                }}
              >
                <span>{pick(lang, ...name)}</span>
                <span className="admin-tab-count">
                  {data?.groupCounts[id] ?? 0}
                </span>
              </button>
            ))}
          </div>
          {loading && (
            <div className="admin-panel-top-right">
              <span className="admin-live-spinner" aria-hidden="true" />
            </div>
          )}
        </div>

        {!data ? (
          loading && (
            <div className="admin-table-skeleton" aria-busy="true">
              {pick(lang, "Đang tải nhật ký…", "Загрузка…")}
            </div>
          )
        ) : !rows.length ? (
          <div className="admin-empty-mini">
            <p>
              {filtered
                ? pick(
                    lang,
                    "Không có hoạt động nào khớp bộ lọc.",
                    "Нет действий по заданному фильтру.",
                  )
                : pick(
                    lang,
                    "Chưa ghi nhận hoạt động nào. Nhật ký bắt đầu từ khi tính năng này được bật.",
                    "Записей пока нет. Журнал ведётся с момента включения.",
                  )}
            </p>
          </div>
        ) : (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered activity-table">
              <thead>
                <tr>
                  <th>{pick(lang, "Hoạt động", "Действие")}</th>
                  <th>{pick(lang, "Chi tiết", "Подробности")}</th>
                  <th>{pick(lang, "Tài khoản", "Аккаунт")}</th>
                  <th>{pick(lang, "Thời gian", "Время")}</th>
                  <th>{pick(lang, "Thiết bị", "Устройство")}</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const who = personOf.get(row.userId);
                  const until = timeOf(row.lastAt, lang);
                  return (
                    <tr key={row.id}>
                      <td>
                        <span className="activity-name">
                          <i
                            className={`activity-dot is-${row.kind === "login-failed" ? "failed" : row.group}`}
                            aria-hidden="true"
                          />
                          <strong>{activityName(row.kind, lang)}</strong>
                          {row.count > 1 && (
                            <span
                              className="admin-chip"
                              title={pick(
                                lang,
                                `${row.count} lần liên tiếp`,
                                `Подряд: ${row.count}`,
                              )}
                            >
                              ×{row.count}
                            </span>
                          )}
                        </span>
                      </td>
                      <td>{activityDetail(row.data, lang) || "—"}</td>
                      <td>
                        {who ? (
                          <button
                            type="button"
                            className="activity-who"
                            onClick={() => choosePerson(who.id)}
                          >
                            @{who.username}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="admin-nowrap">
                        {formatDate(row.at, lang)}
                        {until !== timeOf(row.at, lang) && (
                          <small className="activity-until">
                            {pick(lang, "đến", "до")} {until}
                          </small>
                        )}
                      </td>
                      <td>{row.device || "—"}</td>
                      <td>{row.ip || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableFrame>
        )}

        {data && (
          <div className="admin-table-footer">
            <Pagination
              page={page}
              total={data.total}
              pageSize={pageSize}
              rowCount={rows.length}
              itemLabel={pick(lang, "dòng", "записей")}
              hasMore={data.hasMore}
              disabled={loading}
              extraLeft={
                <span className="admin-muted-note">
                  {pick(
                    lang,
                    `Giữ ${data.keptDays} ngày gần nhất`,
                    `Хранится ${data.keptDays} дней`,
                  )}
                </span>
              }
              onChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
}
