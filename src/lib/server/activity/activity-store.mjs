import {
  activityDetail,
  activityGroups,
  activityKinds,
  activityName,
} from "../../shared/activity.js";
import { csvCell } from "../admin/csv.mjs";
import { createTimeIds, firstIdAt } from "../db/time-ids.mjs";

const DAY_MS = 24 * 60 * 60 * 1000;
/** How long the log is kept. */
export const KEPT_DAYS = 90;
// The same thing done again within this time counts up the line it already has:
// twenty messages in a row are one line, not twenty.
const REPEAT_MS = 10 * 60 * 1000;
const MAX_EXPORT = 5000;
const LOGINS = ["login", "login-google", "register"];

const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });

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
      const offset = body.offset ?? 0;
      if (!Number.isInteger(offset) || offset < 0 || offset > 1000000)
        throw fail("Trang không hợp lệ.");
      const limit = Math.min(100, Math.max(1, Number(body.limit) || 20));
      const groups = Object.keys(activityGroups);
      const [rows, people, logins, submissions, ...counts] = await Promise.all([
        log
          .find(group === "all" ? query : { ...query, group })
          .sort({ _id: -1 })
          .skip(offset)
          .limit(limit)
          .toArray(),
        peopleOf(users),
        log.countDocuments({ ...query, kind: { $in: LOGINS } }),
        log.countDocuments({ ...query, kind: "exam-submit" }),
        ...groups.map((name) => log.countDocuments({ ...query, group: name })),
      ]);
      const groupCounts = Object.fromEntries(
        groups.map((name, i) => [name, counts[i]]),
      );
      groupCounts.all = counts.reduce((sum, count) => sum + count, 0);
      const total = groupCounts[group];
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
