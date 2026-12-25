import {
  activityDetail,
  activityGroups,
  activityKinds,
  activityName,
} from "../../shared/activity.js";
import { csvCell } from "../admin/csv.mjs";
import { createTimeIds, firstIdAt } from "../db/time-ids.mjs";
import { fail } from "../http/errors.mjs";
import { limitOf, offsetOf } from "../http/paging.mjs";

const DAY_MS = 24 * 60 * 60 * 1000;
/** How long the log is kept. */
export const KEPT_DAYS = 90;
// The same thing done again within this time counts up the line it already has:
// twenty messages in a row are one line, not twenty.
const REPEAT_MS = 10 * 60 * 1000;
const MAX_EXPORT = 5000;
const LOGINS = ["login", "login-google", "register"];

/** Midnight in Vietnam at the start of a day like "2026-12-24". */
function startOfDay(value) {
  if (value === undefined || value === "") return null;
  const time = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? Date.parse(`${value}T00:00:00+07:00`)
    : NaN;
  if (Number.isNaN(time)) throw fail("Ngày không hợp lệ.");
  return time;
}

function filterOf(body, users) {
  const query = {};
  if (body.userId) {
    if (!users.some((user) => user.id === body.userId))
      throw fail("Không tìm thấy tài khoản.", 404);
    query.userId = body.userId;
  }
  const from = startOfDay(body.from);
  const to = startOfDay(body.to);
  if (from !== null && to !== null && from > to)
    throw fail("Ngày bắt đầu cần trước ngày kết thúc.");
  // Ids sort by time, so a stretch of time is a stretch of ids.
  if (from !== null || to !== null)
    query._id = {
      ...(from === null ? {} : { $gte: firstIdAt(from) }),
      ...(to === null ? {} : { $lt: firstIdAt(to + DAY_MS) }),
    };
  const group = body.group || "all";
  if (group !== "all" && !Object.hasOwn(activityGroups, group))
    throw fail("Nhóm hoạt động không hợp lệ.");
  return { query, group };
}

/** What every account did on the site, newest first. */
export function createActivityStore(db, now = Date.now) {
  const log = db.collection("activity_log");
  const profiles = db.collection("user_profiles");
  const newId = createTimeIds(now);
  const lastOf = new Map();
  const expiry = (time) => new Date(time + KEPT_DAYS * DAY_MS);

  async function peopleOf(users) {
    const found = await profiles
      .find(
        {},
        {
          projection: {
            _id: 0,
            userId: 1,
            fullName: 1,
            avatarColor: 1,
            avatarFrame: 1,
            avatarUrl: 1,
          },
        },
      )
      .toArray();
    const profileOf = new Map(found.map((row) => [row.userId, row]));
    return users.map(({ id, username, lastActiveAt }) => ({
      id,
      username,
      lastActiveAt,
      fullName: profileOf.get(id)?.fullName || "",
      avatarColor: profileOf.get(id)?.avatarColor || "crimson",
      avatarFrame: profileOf.get(id)?.avatarFrame || "none",
      avatarUrl: profileOf.get(id)?.avatarUrl || "",
    }));
  }

  return {
    async initialize() {
      await log.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await log.createIndex({ userId: 1, _id: -1 });
      await log.createIndex({ group: 1, _id: -1 });
    },

    async record({ userId, kind, data = {}, ip = "", device = "" }) {
      const time = now();
      const same = JSON.stringify([kind, data, ip, device]);
      const last = lastOf.get(userId);
      if (last?.same === same && time - last.time < REPEAT_MS) {
        last.time = time;
        await last.saved;
        await log.updateOne(
          { _id: last.id },
          {
            $inc: { count: 1 },
            $set: { lastAt: new Date(time), expiresAt: expiry(time) },
          },
        );
        return;
      }
      const id = newId();
      const saved = log.insertOne({
        _id: id,
        userId,
        kind,
        group: activityKinds[kind][0],
        data,
        ip,
        device,
        count: 1,
        at: new Date(time),
        lastAt: new Date(time),
        expiresAt: expiry(time),
      });
      lastOf.set(userId, { same, time, id, saved });
      try {
        await saved;
      } catch (error) {
        // There is no line to count up.
        if (lastOf.get(userId)?.id === id) lastOf.delete(userId);
        throw error;
      }
    },

    async list(body, users) {
      const { query, group } = filterOf(body, users);
      const offset = offsetOf(body.offset);
      const limit = limitOf(body.limit, 20, 100);
      const groups = Object.keys(activityGroups);
      const listQuery = group === "all" ? query : { ...query, group };
      const [facets, people] = await Promise.all([
        log
          .aggregate([
            { $match: query },
            {
              $facet: {
                rows: [
                  ...(group === "all" ? [] : [{ $match: { group } }]),
                  { $sort: { _id: -1 } },
                  { $skip: offset },
                  { $limit: limit },
                ],
                byGroup: [{ $group: { _id: "$group", count: { $sum: 1 } } }],
                byKind: [
                  {
                    $match: {
                      kind: { $in: [...LOGINS, "exam-submit"] },
                    },
                  },
                  { $group: { _id: "$kind", count: { $sum: 1 } } },
                ],
              },
            },
          ])
          .toArray(),
        body.includePeople === false ? Promise.resolve([]) : peopleOf(users),
      ]);
      const result = facets?.[0] || {};
      const rows = result.rows || [];
      const groupCounts = Object.fromEntries(groups.map((name) => [name, 0]));
      let totalAll = 0;
      for (const entry of result.byGroup || []) {
        if (Object.hasOwn(groupCounts, entry._id)) {
          groupCounts[entry._id] = entry.count || 0;
        }
        totalAll += entry.count || 0;
      }
      groupCounts.all = totalAll;
      let logins = 0;
      let submissions = 0;
      for (const entry of result.byKind || []) {
        if (LOGINS.includes(entry._id)) logins += entry.count || 0;
        else if (entry._id === "exam-submit") submissions = entry.count || 0;
      }
      const total = listQuery === query ? totalAll : groupCounts[group] || 0;
      return {
        rows: rows.map(({ _id, userId, expiresAt: _expiresAt, ...row }) => ({
          id: _id,
          userId,
          ...row,
        })),
        total,
        hasMore: offset + rows.length < total,
        groupCounts,
        summary: { logins, submissions },
        users: people,
        keptDays: KEPT_DAYS,
      };
    },

    async export(body, users) {
      const { query, group } = filterOf(body, users);
      const [rows, people] = await Promise.all([
        log
          .find(group === "all" ? query : { ...query, group })
          .sort({ _id: -1 })
          .limit(MAX_EXPORT)
          .toArray(),
        peopleOf(users),
      ]);
      const personOf = new Map(people.map((person) => [person.id, person]));
      const lines = [
        [
          "STT",
          "Bat dau",
          "Ket thuc",
          "Tai khoan",
          "Ho ten",
          "Nhom",
          "Hoat dong",
          "Chi tiet",
          "So lan",
          "Thiet bi",
          "IP",
        ],
        ...rows.map((row, i) => [
          i + 1,
          row.at.toISOString(),
          row.lastAt.toISOString(),
          personOf.get(row.userId)?.username || "",
          personOf.get(row.userId)?.fullName || "",
          activityGroups[row.group][0],
          activityName(row.kind, "vi"),
          activityDetail(row.data, "vi"),
          row.count,
          row.device,
          row.ip,
        ]),
      ];
      return {
        csv: `\uFEFF${lines.map((line) => line.map(csvCell).join(",")).join("\r\n")}`,
        filename: `russo-activity-${new Date(now()).toISOString().slice(0, 10)}.csv`,
        total: rows.length,
      };
    },
  };
}
