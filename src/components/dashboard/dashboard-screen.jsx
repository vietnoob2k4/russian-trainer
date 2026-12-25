"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { apiGet } from "@/lib/client/api-client";
import { usePaginatedResource } from "@/lib/client/use-paginated-resource";
import { formatDate, levels, levelNames } from "@/lib/client/constants";
import { levelNamesRu, pick, profileLabel, skillLabel } from "@/lib/shared/i18n";
import { BlogMiniCalendar } from "@/components/blog/blog-calendar";
import { useRussoTheme } from "@/lib/client/theme";

const QUICK_PROFILES = [
  {
    id: "mixed",
    icon: "◈",
    viDesc: "Nghe, nói, đọc, viết cân bằng",
    ruDesc: "Все 4 навыка в одном занятии",
  },
  {
    id: "listening",
    icon: "♪",
    viDesc: "Nghe hiểu & chép chính tả",
    ruDesc: "Аудирование и диктант",
  },
  {
    id: "speaking",
    icon: "◉",
    viDesc: "Ghi âm nói & hội thoại",
    ruDesc: "Устная речь и диалоги",
  },
  {
    id: "grammar",
    icon: "✎",
    viDesc: "6 cách, thể động từ & điền từ",
    ruDesc: "Падежи, виды глагола и тесты",
  },
];

function extractDay(entry) {
  if (entry.day) return entry.day;
  if (!entry.date) return "";
  return String(entry.date).slice(0, 10);
}

export function DashboardScreen() {
  const {
    user,
    settings,
    updateSettings,
    history,
    exam,
    result,
    connected,
    busy,
    start,
    navigate,
    lang,
  } = useTrainer();

  const historyResource = usePaginatedResource("/api/history");
  const examsResource = usePaginatedResource("/api/exams");
  const [dbStats, setDbStats] = useState(null);
  const [assignmentsData, setAssignmentsData] = useState(null);

  useEffect(() => {
    if (!connected) {
      setDbStats(null);
      setAssignmentsData(null);
      return;
    }
    let cancelled = false;
    apiGet("/api/stats")
      .then((data) => {
        if (!cancelled && data) setDbStats(data);
      })
      .catch(() => {});
    apiGet("/api/assignments")
      .then((data) => {
        if (!cancelled && data) setAssignmentsData(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [connected, history.length]);

  const records = connected
    ? historyResource.data?.attempts || history
    : history;
  const recentAttempts = records.slice(0, 4);
  const scored = records.filter((x) => Number.isFinite(x.score));
  const average = dbStats
    ? dbStats.averageScore
    : scored.length
      ? Math.round(scored.reduce((sum, x) => sum + x.score, 0) / scored.length)
      : 0;
  const totalCount = dbStats ? dbStats.totalCount : records.length;
  const activeDays = dbStats
    ? dbStats.activeDays
    : new Set(records.map(extractDay).filter(Boolean)).size;
  const streak = dbStats?.streak || 0;
  const longestStreak = dbStats?.longestStreak || 0;
  const todayCount = dbStats?.todayCount || 0;
  const todayQuestions = dbStats?.todayQuestions || 0;
  const mistakeCount = dbStats?.mistakeCount || 0;
  const skillStats = (dbStats?.skillStats || []).filter((item) => item.graded > 0);
  const weakestSkill = skillStats.length
    ? [...skillStats].sort((a, b) => a.score - b.score)[0]
    : null;
  const savedExams = (examsResource.data?.exams || []).slice(0, 3);
  const hasActiveExam = !!exam && !result;
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const isXhcn = useRussoTheme() === "red-gold";

  const levelStats = levels.map((lvl, idx) => {
    const dbItem = dbStats?.levelStats?.find((item) => item.level === lvl);
    if (dbItem) {
      return {
        level: lvl,
        name: lang === "ru" ? levelNamesRu[idx] : levelNames[idx],
        count: dbItem.count,
        best: dbItem.best,
      };
    }
    const items = records.filter((r) => r.level === lvl);
    const best = items.reduce(
      (max, r) => (Number.isFinite(r.score) && r.score > max ? r.score : max),
      0,
    );
    return {
      level: lvl,
      name: lang === "ru" ? levelNamesRu[idx] : levelNames[idx],
      count: items.length,
      best,
    };
  });

  const displayName =
    user?.username || pick(lang, "Học viên Russo", "Ученик Russo");

  return (
    <div className="dash-root">
      {/* Hero Banner */}
      <section className="dash-hero">
        <div className="dash-hero-copy">
          <div className="eyebrow">
            {pick(
              lang,
              "BẢNG ĐIỀU KHIỂN HỌC VIÊN · RUSSO",
              "ПАНЕЛЬ УЧЕНИКА · RUSSO",
            )}
          </div>
          <h1>
            {pick(
              lang,
              <>
                Xin chào, <em>{displayName}</em>!
              </>,
              <>
                С возвращением, <em>{displayName}</em>!
              </>,
            )}
          </h1>
          <p className="lead">
            {pick(
              lang,
              "Theo dõi tiến độ tiếng Nga A1–C2, mở nhanh bài luyện phù hợp trình độ và xem lại lịch sử làm bài của riêng bạn.",
              "Отслеживайте прогресс A1–C2, запускайте тренировку в один клик и пересматривайте историю попыток.",
            )}
          </p>
          <div className="dash-hero-actions">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => start({ random: true })}
            >
              {busy
                ? pick(lang, "Đang chuẩn bị đề…", "Готовим задания…")
                : pick(
                    lang,
                    `Luyện nhanh · ${settings.level} (${settings.count} câu) →`,
                    `Быстрый старт · ${settings.level} (${settings.count} вопр.) →`,
                  )}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => start({ random: true, count: 10 })}
            >
              {pick(lang, "Ôn nhanh 10 câu", "Мини-тест · 10 вопр.")}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => navigate("/practice")}
            >
              {pick(lang, "Thiết kế buổi luyện tập", "Настроить занятие")}
            </button>
          </div>
        </div>

        <aside className="coach-card dash-focus-card">
          <div className="coach-monogram" aria-hidden="true">
            Я
          </div>
          <span className="eyebrow">
            {pick(lang, "MỤC TIÊU HIỆN TẠI", "ТЕКУЩАЯ ЦЕЛЬ")}
          </span>
          <h2>
            {pick(
              lang,
              `Trình độ ${settings.level}`,
              `Уровень ${settings.level}`,
            )}
          </h2>
          <p>
            {pick(
              lang,
              "Маленькие шаги. Большие перемены. — Mỗi ngày 20 phút đều đặn sẽ tạo khác biệt lớn.",
              "Маленькие шаги. Большие перемены. — 20 минут каждый день формируют уверенность.",
            )}
          </p>
          <div className="dash-focus-actions">
            <Link className="dash-focus-link" href="/library">
              {pick(lang, "Mở kho đề đã lưu →", "Открыть банк тестов →")}
            </Link>
            <Link className="dash-focus-link" href="/feedback">
              {pick(lang, "Góp ý & Phản ánh →", "Отзывы и обращения →")}
            </Link>
            <Link className="dash-focus-link" href="/">
              {pick(lang, "Đọc Blog tiếng Nga →", "Читать блог →")}
            </Link>
          </div>
        </aside>
      </section>

      {/* Active Session Resume Strip */}
      {hasActiveExam && (
        <section className="panel dash-resume-banner">
          <div>
            <span className="badge">
              {pick(lang, "ĐANG LÀM DỞ", "НЕЗАВЕРШЁННЫЙ ТЕСТ")}
            </span>
            <h3>
              {exam.title ||
                pick(
                  lang,
                  `Bài luyện trình độ ${exam.level || settings.level}`,
                  `Занятие уровня ${exam.level || settings.level}`,
                )}
            </h3>
            <p className="tiny">
              {pick(
                lang,
                "Bài làm hiện tại của bạn vẫn đang được giữ nguyên.",
                "Ваши текущие ответы сохранены.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => navigate("/exam")}
          >
            {pick(lang, "Tiếp tục làm bài →", "Продолжить →")}
          </button>
        </section>
      )}

      {(assignmentsData?.assignments || []).filter((a) => !a.completed).length >
        0 && (
        <section className="panel dash-resume-banner">
          <div>
            <span className="badge">
              {pick(
                lang,
                `BÀI TẬP ĐƯỢC GIAO (${assignmentsData.summary.pending})`,
                `НАЗНАЧЕННЫЕ ЗАДАНИЯ (${assignmentsData.summary.pending})`,
              )}
            </span>
            <h3>
              {assignmentsData.assignments.find((a) => !a.completed)?.title}
            </h3>
            <p className="tiny">
              {assignmentsData.assignments.find((a) => !a.completed)?.className}
              {assignmentsData.assignments.find((a) => !a.completed)?.dueAt
                ? ` · ${pick(lang, "Hạn:", "Срок:")} ${assignmentsData.assignments.find((a) => !a.completed).dueAt}`
                : ""}
            </p>
          </div>
          <div className="cls-row-actions">
            <Link className="secondary" href="/assignments">
              {pick(lang, "Xem tất cả", "Все задания")}
            </Link>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() =>
                start({
                  examId: assignmentsData.assignments.find((a) => !a.completed)
                    .examId,
                })
              }
            >
              {pick(lang, "Làm bài ngay →", "Начать →")}
            </button>
          </div>
        </section>
      )}

      {mistakeCount > 0 && (
        <section className="panel dash-resume-banner dash-mistake-banner">
          <div>
            <span className="badge">
              {pick(
                lang,
                `NGÂN HÀNG CÂU SAI (${mistakeCount})`,
                `РАБОТА НАД ОШИБКАМИ (${mistakeCount})`,
              )}
            </span>
            <h3>
              {pick(
                lang,
                `Bạn có ${mistakeCount} câu trả lời chưa đạt 100 điểm`,
                `Накопилось вопросов для повторения: ${mistakeCount}`,
              )}
            </h3>
            <p className="tiny">
              {pick(
                lang,
                "Ôn lại ngay để ghi nhớ sâu — không tốn lượt gọi AI. Câu làm đúng lại sẽ tự rút khỏi danh sách.",
                "Повторите без затрат на ИИ — при верном ответе вопрос автоматически исчезнет из списка.",
              )}
            </p>
          </div>
          <div className="cls-row-actions">
            <Link className="secondary" href="/mistakes">
              {pick(lang, "Mở sổ câu sai", "Открыть список")}
            </Link>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() =>
                start({
                  mistakes: true,
                  count: Math.min(20, mistakeCount),
                })
              }
            >
              {pick(lang, "Ôn lại ngay →", "Повторить →")}
            </button>
          </div>
        </section>
      )}

      {/* 4 KPI Cards */}
      <section className="dash-kpis" aria-label="Thống kê tổng quan">
        <article className="stat">
          <span className="stat-icon" aria-hidden="true">
            ▤
          </span>
          <div>
            <strong>{totalCount}</strong>
            <small>
              {todayCount > 0
                ? pick(
                    lang,
                    `Hôm nay: ${todayCount} bài (${todayQuestions} câu)`,
                    `Сегодня: ${todayCount} (${todayQuestions} вопр.)`,
                  )
                : pick(lang, "Bài đã hoàn thành", "Пройдено тестов")}
            </small>
          </div>
        </article>
        <article className="stat">
          <span className="stat-icon" aria-hidden="true">
            ◎
          </span>
          <div>
            <strong>{average} / 100</strong>
            <small>{pick(lang, "Điểm trung bình", "Средний балл")}</small>
          </div>
        </article>
        <article className="stat dash-stat-streak">
          <span className="stat-icon" aria-hidden="true">
            ✦
          </span>
          <div>
            <strong>
              {pick(lang, `${streak} ngày`, `${streak} дн.`)}
            </strong>
            <small>
              {longestStreak > 0
                ? pick(
                    lang,
                    `Chuỗi liên tiếp · Kỷ lục ${longestStreak} (${activeDays} ngày)`,
                    `Серия · Рекорд ${longestStreak} (всего ${activeDays})`,
                  )
                : pick(lang, "Chuỗi ngày học liên tiếp", "Дней подряд")}
            </small>
          </div>
        </article>
        <article className="stat dash-stat-level">
          <span className="stat-icon" aria-hidden="true">
            ★
          </span>
          <div>
            <strong>{settings.level}</strong>
            <small>
              {pick(lang, "Trình độ đang chọn", "Выбранный уровень")}
            </small>
          </div>
        </article>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="dash-grid">
        <div className="dash-main-col">
          {/* CEFR Level Progress */}
          <section className="panel dash-card">
            <div className="dash-card-head">
              <div>
                <div className="eyebrow">
                  {pick(lang, "LỘ TRÌNH CEFR", "ШКАЛА CEFR")}
                </div>
                <h2>
                  {pick(
                    lang,
                    "Tiến độ theo từng trình độ A1–C2",
                    "Прогресс по уровням A1–C2",
                  )}
                </h2>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() => navigate("/practice")}
              >
                {pick(lang, "Đổi cấu hình →", "Настроить →")}
              </button>
            </div>
            <div className="dash-cefr-grid">
              {levelStats.map((item) => {
                const selected = settings.level === item.level;
                return (
                  <button
                    key={item.level}
                    type="button"
                    className={`dash-cefr-tile${selected ? " selected" : ""}`}
                    onClick={() => updateSettings({ level: item.level })}
                    aria-pressed={selected}
                  >
                    <div className="dash-cefr-top">
                      <span className="dash-cefr-badge">{item.level}</span>
                      <span className="tiny">
                        {item.count > 0
                          ? pick(lang, `${item.count} bài`, `${item.count} тем`)
                          : pick(lang, "Chưa làm", "Новый")}
                      </span>
                    </div>
                    <strong>{item.name}</strong>
                    <div className="dash-cefr-bar" aria-hidden="true">
                      <span
                        style={{
                          width: `${item.count > 0 ? Math.max(18, item.best) : 0}%`,
                        }}
                      />
                    </div>
                    <small className="tiny">
                      {item.count > 0
                        ? pick(
                            lang,
                            `Cao nhất: ${item.best}/100`,
                            `Лучший: ${item.best}/100`,
                          )
                        : pick(lang, "Bấm để chọn luyện", "Нажмите для выбора")}
                    </small>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Skill Breakdown */}
          {skillStats.length > 0 && (
            <section className="panel dash-card">
              <div className="dash-card-head">
                <div>
                  <div className="eyebrow">
                    {pick(lang, "PHÂN TÍCH KỸ NĂNG", "АНАЛИЗ НАВЫКОВ")}
                  </div>
                  <h2>
                    {pick(
                      lang,
                      "Độ chính xác theo 6 kỹ năng",
                      "Точность по 6 навыкам",
                    )}
                  </h2>
                </div>
                {weakestSkill && weakestSkill.score < 85 && (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => navigate("/mistakes")}
                  >
                    {pick(
                      lang,
                      `Ưu tiên ôn: ${skillLabel(weakestSkill.skill, lang)}`,
                      `Подтянуть: ${skillLabel(weakestSkill.skill, lang)}`,
                    )}
                  </button>
                )}
              </div>
              <div className="dash-skills-breakdown">
                {skillStats.map((item) => {
                  const tone =
                    item.score >= 80
                      ? "good"
                      : item.score >= 55
                        ? "mid"
                        : "low";
                  return (
                    <div className="dash-skill-meter" key={item.skill}>
                      <div className="dash-skill-meter-top">
                        <strong>{skillLabel(item.skill, lang)}</strong>
                        <span className="tiny">
                          {item.score}/100 ·{" "}
                          {pick(
                            lang,
                            `${item.graded} câu`,
                            `${item.graded} вопр.`,
                          )}
                        </span>
                      </div>
                      <div className="dash-cefr-bar" aria-hidden="true">
                        <span
                          className={`is-${tone}`}
                          style={{ width: `${Math.max(4, item.score)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Recent Attempts */}
          <section className="panel dash-card">
            <div className="dash-card-head">
              <div>
                <div className="eyebrow">
                  {pick(lang, "HOẠT ĐỘNG GẦN ĐÂY", "НЕДАВНИЕ ПОПЫТКИ")}
                </div>
                <h2>{pick(lang, "Bài làm gần đây", "Последние результаты")}</h2>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() => navigate("/history")}
              >
                {pick(lang, "Xem tất cả →", "Вся история →")}
              </button>
            </div>

            {historyResource.loading && !recentAttempts.length ? (
              <p className="dash-muted-note" role="status">
                {pick(lang, "Đang tải lịch sử…", "Загружаем историю…")}
              </p>
            ) : recentAttempts.length === 0 ? (
              <div className="dash-empty-inline">
                <p>
                  {pick(
                    lang,
                    "Bạn chưa hoàn thành bài luyện tập nào. Hãy làm thử một bộ 30 câu để ghi nhận điểm đầu tiên!",
                    "У вас пока нет завершённых попыток. Пройдите первый вариант из 30 вопросов!",
                  )}
                </p>
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() => start({ random: true })}
                >
                  {pick(lang, "Làm bài đầu tiên →", "Начать первый тест →")}
                </button>
              </div>
            ) : (
              <div className="dash-attempt-list">
                {recentAttempts.map((entry, idx) => (
                  <article
                    className="dash-attempt-row"
                    key={entry.id || `${entry.date}-${idx}`}
                  >
                    <div className="dash-attempt-info">
                      <h3>{entry.title}</h3>
                      <p className="tiny">
                        {formatDate(entry.date, lang)} ·{" "}
                        {pick(
                          lang,
                          `${entry.count || 30} câu`,
                          `${entry.count || 30} вопр.`,
                        )}{" "}
                        ·{" "}
                        {entry.sessionMode === "exam"
                          ? pick(lang, "Thi", "Экзамен")
                          : pick(lang, "Luyện tập", "Тренировка")}
                      </p>
                    </div>
                    <div className="dash-attempt-right">
                      <span className="dash-score-pill">
                        {entry.score ?? "—"}
                        <small>/100</small>
                      </span>
                      {entry.id && entry.cloud !== false && (
                        <button
                          type="button"
                          className="secondary"
                          disabled={busy}
                          onClick={() =>
                            navigate(`/history/${encodeURIComponent(entry.id)}`)
                          }
                        >
                          {pick(lang, "Xem lại", "Разбор")}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="dash-side-col">
          {/* Interactive Russian Mini Calendar */}
          <section className="panel dash-card dash-cal-card">
            <BlogMiniCalendar
              isXhcn={isXhcn}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
          </section>

          {/* Quick Skill Launchers */}
          <section className="panel dash-card">
            <div className="dash-card-head">
              <div>
                <div className="eyebrow">
                  {pick(lang, "LUYỆN NHANH", "БЫСТРЫЙ ВЫБОР")}
                </div>
                <h2>
                  {pick(lang, "Chọn kỹ năng muốn rèn", "Навыки для практики")}
                </h2>
              </div>
            </div>
            <div className="dash-skill-list">
              {QUICK_PROFILES.map((item) => {
                const active = settings.profile === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busy}
                    className={`dash-skill-item${active ? " active" : ""}`}
                    onClick={() => {
                      updateSettings({ profile: item.id });
                      navigate("/practice");
                    }}
                  >
                    <span className="dash-skill-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <div className="dash-skill-text">
                      <strong>{profileLabel(item.id, lang)}</strong>
                      <small>{lang === "ru" ? item.ruDesc : item.viDesc}</small>
                    </div>
                    <span aria-hidden="true">→</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Saved Exams / Quick Resources */}
          <section className="panel dash-card">
            <div className="dash-card-head">
              <div>
                <div className="eyebrow">
                  {pick(lang, "KHO ĐỀ & TÀI LIỆU", "БАНК И МАТЕРИАЛЫ")}
                </div>
                <h2>
                  {connected && savedExams.length > 0
                    ? pick(lang, "Đề có sẵn trong kho", "Готовые тесты в базе")
                    : pick(lang, "Lối tắt hữu ích", "Полезные разделы")}
                </h2>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() => navigate("/library")}
              >
                {pick(lang, "Kho đề", "Банк")}
              </button>
            </div>

            {connected && savedExams.length > 0 ? (
              <div className="dash-saved-list">
                {savedExams.map((item) => (
                  <div className="dash-saved-row" key={item.id}>
                    <div>
                      <strong>{item.title}</strong>
                      <small className="tiny">
                        {pick(
                          lang,
                          `${item.count} câu · ${formatDate(item.createdAt, lang)}`,
                          `${item.count} вопр. · ${formatDate(item.createdAt, lang)}`,
                        )}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="primary"
                      disabled={busy}
                      onClick={() => start({ examId: item.id })}
                    >
                      {pick(lang, "Làm ngay", "Начать")}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dash-shortcut-links">
                <Link className="dash-shortcut" href="/guide">
                  <span>✧ {pick(lang, "Cách học hiệu quả", "Методика")}</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link className="dash-shortcut" href="/">
                  <span>
                    ✎ {pick(lang, "Blog tự học tiếng Nga", "Блог о русском")}
                  </span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link className="dash-shortcut" href="/history">
                  <span>
                    ◷ {pick(lang, "Lịch sử làm bài", "История попыток")}
                  </span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
