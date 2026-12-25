"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { exerciseTypes } from "@/lib/shared/exercise-types";
import { formatDate } from "@/lib/client/constants";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";
import {
  CreateExamDialog,
  CreateQuestionDialog,
  ExamDetailDialog,
  QuestionDetailDialog,
} from "./admin-exercise-dialogs";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const DEFAULT_EXAM_ADV = {
  level: "",
  origin: "all",
  state: "all",
};

const DEFAULT_QUESTION_ADV = {
  type: "",
  level: "",
};

function OriginTag({ origin, lang }) {
  if (origin === "sample") {
    return (
      <span className="admin-status-pill is-success">
        {pick(lang, "Bộ mẫu", "Шаблон")}
      </span>
    );
  }
  if (origin === "admin") {
    return (
      <span className="admin-status-pill is-warning">
        {pick(lang, "Quản trị tạo", "Админ")}
      </span>
    );
  }
  return (
    <span className="admin-status-pill is-muted">{pick(lang, "AI", "ИИ")}</span>
  );
}

export function AdminExercisesScreen() {
  const searchParams = useSearchParams();
  const { api, can, lang } = useTrainer();
  const canExamView = can("EXAM_VIEW");
  const canExamManage = can("EXAM_MANAGE");
  const canQuestionView = can("QUESTION_VIEW");
  const urlTab = searchParams.get("tab");

  const [section, setSection] = useState(
    (urlTab === "questions" || urlTab === "audio") && canQuestionView
      ? "questions"
      : canExamView
        ? "exams"
        : canQuestionView
          ? "questions"
          : "exams",
  );

  useEffect(() => {
    if ((urlTab === "questions" || urlTab === "audio") && canQuestionView) {
      setSection("questions");
      setPage(0);
    } else if (urlTab !== "questions" && urlTab !== "audio" && canExamView) {
      setSection("exams");
      setPage(0);
    }
    if (urlTab === "import" && canExamManage) {
      setImportOpen(true);
      setAudioOpen(false);
    } else if (urlTab === "audio" && canExamManage) {
      setAudioOpen(true);
      setImportOpen(false);
    }
  }, [canExamManage, canExamView, canQuestionView, urlTab]);
  const [liveSearch, setLiveSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showSearchCard, setShowSearchCard] = useState(false);

  const [examAdv, setExamAdv] = useState(DEFAULT_EXAM_ADV);
  const [examSort, setExamSort] = useState("NEWEST");

  const [qAdv, setQAdv] = useState(DEFAULT_QUESTION_ADV);
  const [qSort, setQSort] = useState("NEWEST");

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [banner, setBanner] = useState("");
  const [exporting, setExporting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [openMenuId, setOpenMenuId] = useState(null);
  const [examDetail, setExamDetail] = useState(null);
  const [qDetail, setQDetail] = useState(null);
  const [createExamOpen, setCreateExamOpen] = useState(false);
  const [createQOpen, setCreateQOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importTitle, setImportTitle] = useState("");
  const [importLevel, setImportLevel] = useState("A1");
  const [audioOpen, setAudioOpen] = useState(false);
  const [audioQuestionId, setAudioQuestionId] = useState("");
  const [audioResult, setAudioResult] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyAction, setBusyAction] = useState(false);

  const reqSeqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(liveSearch);
      setPage(0);
    }, 220);
    return () => clearTimeout(timer);
  }, [liveSearch]);

  useEffect(() => {
    if (!openMenuId) return;
    const onDocClick = (e) => {
      if (!e.target.closest?.(".admin-row-menu-wrap")) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [openMenuId]);

  const loadData = useCallback(async () => {
    if (section === "exams" && !canExamView) return;
    if (section === "questions" && !canQuestionView) return;
    const seq = ++reqSeqRef.current;
    setLoading((prev) => prev || !data);
    setIsSearching(true);
    setLoadError("");
    try {
      const payload =
        section === "exams"
          ? {
              action: "list",
              search: debouncedSearch,
              state: examAdv.state,
              level: examAdv.level,
              origin: examAdv.origin,
              sort: examSort,
              offset: page * pageSize,
              limit: pageSize,
            }
          : {
              action: "list",
              search: debouncedSearch,
              type: qAdv.type,
              level: qAdv.level,
              sort: qSort,
              offset: page * pageSize,
              limit: pageSize,
            };
      const res = await api(`/api/admin/${section}`, payload);
      if (seq !== reqSeqRef.current) return;
      setData(res);
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setLoadError(err.message);
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
        setIsSearching(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    api,
    canExamView,
    canQuestionView,
    debouncedSearch,
    examAdv.level,
    examAdv.origin,
    examAdv.state,
    examSort,
    page,
    pageSize,
    qAdv.level,
    qAdv.type,
    qSort,
    section,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function switchSection(next) {
    setSection(next);
    setData(null);
    setPage(0);
    setOpenMenuId(null);
    setBanner("");
    setLoadError("");
  }

  function resetAllFilters() {
    setLiveSearch("");
    setDebouncedSearch("");
    setExamAdv(DEFAULT_EXAM_ADV);
    setQAdv(DEFAULT_QUESTION_ADV);
    setPage(0);
  }

  async function openExamDetail(id) {
    setBusyAction(true);
    setLoadError("");
    try {
      const res = await api("/api/admin/exams", { action: "detail", id });
      setExamDetail(res.exam);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function toggleArchiveExam(row) {
    setBusyAction(true);
    setLoadError("");
    setBanner("");
    try {
      await api("/api/admin/exams", {
        action: "update",
        id: row.id,
        archived: !row.archived,
      });
      setBanner(
        row.archived
          ? pick(
              lang,
              `Đã khôi phục bài tập "${row.title}".`,
              `Тест «${row.title}» восстановлен.`,
            )
          : pick(
              lang,
              `Đã ẩn bài tập "${row.title}".`,
              `Тест «${row.title}» скрыт.`,
            ),
      );
      await loadData();
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSeedSamples() {
    setSeeding(true);
    setLoadError("");
    setBanner("");
    try {
      const res = await api("/api/admin/exams", { action: "seed" });
      setBanner(
        pick(
          lang,
          `Đã đồng bộ ${res.seeded || 12} bộ bài tập mẫu chuẩn CEFR & 4 kỹ năng vào kho.`,
          `Синхронизировано ${res.seeded || 12} шаблонных наборов.`,
        ),
      );
      await loadData();
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setSeeding(false);
    }
  }

  async function handleExportCsv() {
    setExporting(true);
    setLoadError("");
    try {
      const payload =
        section === "exams"
          ? {
              action: "export",
              search: debouncedSearch,
              state: examAdv.state,
              level: examAdv.level,
              origin: examAdv.origin,
              sort: examSort,
            }
          : {
              action: "export",
              search: debouncedSearch,
              type: qAdv.type,
              level: qAdv.level,
              sort: qSort,
            };
      const res = await api(`/api/admin/${section}`, payload);
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        res.filename ||
        (section === "exams" ? "russo-exams.csv" : "russo-questions.csv");
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setExporting(false);
    }
  }

  async function handleBulkImportSubmit(e) {
    e.preventDefault();
    if (!importText.trim() || busyAction) return;
    setBusyAction(true);
    setLoadError("");
    setBanner("");
    try {
      const res = await api("/api/admin/exams", {
        action: "import",
        title: importTitle.trim(),
        level: importLevel,
        text: importText,
      });
      setBanner(
        pick(
          lang,
          `Đã nhập ${res.imported} câu hỏi${res.examId ? " và tạo bộ đề mới" : ""}${res.skipped ? ` (bỏ qua ${res.skipped})` : ""}.`,
          `Импортировано вопросов: ${res.imported}${res.skipped ? ` (пропущено: ${res.skipped})` : ""}.`,
        ),
      );
      setImportOpen(false);
      setImportText("");
      setImportTitle("");
      await loadData();
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleAudioFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setLoadError(pick(lang, "Tệp âm thanh tối đa 2 MB.", "Максимум 2 МБ."));
      return;
    }
    setBusyAction(true);
    setLoadError("");
    setAudioResult(null);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("read error"));
        reader.readAsDataURL(file);
      });
      const res = await api("/api/admin/questions", {
        action: "upload-audio",
        mime: file.type,
        data: dataUrl,
        questionId: audioQuestionId.trim() || undefined,
      });
      setAudioResult(res);
      setBanner(
        pick(
          lang,
          `Đã tải lên audio (${res.audioId}).`,
          `Аудио загружено (${res.audioId}).`,
        ),
      );
      if (res.linkedQuestionId) await loadData();
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusyAction(true);
    setLoadError("");
    setBanner("");
    try {
      await api(`/api/admin/${deleteTarget.target}`, {
        action: "delete",
        id: deleteTarget.id,
      });
      setBanner(
        deleteTarget.target === "exams"
          ? pick(lang, "Đã xóa bài tập.", "Тест удалён.")
          : pick(lang, "Đã xóa câu hỏi.", "Вопрос удалён."),
      );
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  if (!canExamView && !canQuestionView) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>{pick(lang, "Không có quyền quản lý bài tập", "Нет доступа")}</h1>
      </section>
    );
  }

  const rows = data?.rows || [];
  const tabCounts = data?.tabCounts || { all: 0, active: 0, archived: 0 };
  const activeFilterCount =
    section === "exams"
      ? [
          liveSearch.trim(),
          examAdv.level,
          examAdv.origin !== "all" ? examAdv.origin : "",
          examAdv.state !== "all" ? examAdv.state : "",
        ].filter(Boolean).length
      : [liveSearch.trim(), qAdv.type, qAdv.level].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0;

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Quản lý bài tập", "Управление заданиями")}
        badge={
          data
            ? section === "exams"
              ? `${tabCounts.all} ${pick(lang, "bộ đề", "тестов")} · ${data.totalQuestions ?? 0} ${pick(lang, "câu", "вопр.")}`
              : `${data.summary?.total ?? data.total} ${pick(lang, "câu hỏi", "вопросов")}`
            : null
        }
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearchCard}
          onToggle={() => setShowSearchCard((v) => !v)}
          activeCount={activeFilterCount}
          lang={lang}
        />
        {canExamView && canQuestionView && (
          <div
            className="admin-segmented"
            role="group"
            aria-label={pick(lang, "Phân hệ bài tập", "Раздел заданий")}
          >
            <button
              type="button"
              className={section === "exams" ? "active" : ""}
              onClick={() => switchSection("exams")}
            >
              {pick(lang, "Bộ bài tập", "Тесты")}
            </button>
            <button
              type="button"
              className={section === "questions" ? "active" : ""}
              onClick={() => switchSection("questions")}
            >
              {pick(lang, "Ngân hàng câu hỏi", "Банк вопросов")}
            </button>
          </div>
        )}
        {canExamManage && section === "exams" && (
          <button
            type="button"
            className="admin-btn-outline"
            disabled={seeding}
            onClick={handleSeedSamples}
          >
            {seeding
              ? pick(lang, "Đang nạp…", "Загрузка…")
              : pick(lang, "Nạp bộ đề mẫu", "Добавить шаблоны")}
          </button>
        )}
        {canExamManage && (
          <>
            <button
              type="button"
              className="admin-btn-outline"
              onClick={() => {
                setImportOpen((v) => !v);
                setAudioOpen(false);
              }}
            >
              {pick(lang, "↑ Nhập CSV/JSON", "↑ Импорт CSV/JSON")}
            </button>
            <button
              type="button"
              className="admin-btn-outline"
              onClick={() => {
                setAudioOpen((v) => !v);
                setImportOpen(false);
              }}
            >
              {pick(lang, "♪ Tải Audio", "♪ Загрузить аудио")}
            </button>
            <button
              type="button"
              className="admin-btn-primary"
              onClick={() =>
                section === "exams"
                  ? setCreateExamOpen(true)
                  : setCreateQOpen(true)
              }
            >
              +{" "}
              {section === "exams"
                ? pick(lang, "Thêm bài tập", "Новый тест")
                : pick(lang, "Thêm câu hỏi", "Новый вопрос")}
            </button>
          </>
        )}
      </AdminListBar>

      {canExamManage && importOpen && (
        <form className="panel admin-card" onSubmit={handleBulkImportSubmit}>
          <h3>
            {pick(
              lang,
              "Nhập hàng loạt câu hỏi / bộ đề (CSV hoặc JSON)",
              "Массовый импорт вопросов (CSV / JSON)",
            )}
          </h3>
          <p className="tiny">
            {pick(
              lang,
              "CSV cột: type, prompt, options (ngăn cách bằng |), answer, hint, explanation, context, audioText. Hoặc dán mảng JSON.",
              "Столбцы CSV: type, prompt, options (через |), answer, hint, explanation, context, audioText. Либо JSON-массив.",
            )}
          </p>
          <div className="fb-two-cols">
            <label className="admin-field">
              <span>
                {pick(
                  lang,
                  "Tên bộ đề mới (tùy chọn)",
                  "Название теста (необязательно)",
                )}
              </span>
              <input
                maxLength={120}
                value={importTitle}
                onChange={(e) => setImportTitle(e.target.value)}
                placeholder={pick(lang, "Để trống nếu chỉ nạp câu hỏi", "")}
              />
            </label>
            <label className="admin-field">
              <span>{pick(lang, "Trình độ", "Уровень")}</span>
              <select
                value={importLevel}
                onChange={(e) => setImportLevel(e.target.value)}
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <input
            type="file"
            accept=".csv,.tsv,.json,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const r = new FileReader();
              r.onload = () => setImportText(String(r.result || ""));
              r.readAsText(file, "utf-8");
            }}
          />
          <textarea
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={
              'choice,"Привет — nghĩa là gì?",xin chào|tạm biệt|cảm ơn,xin chào,,Từ chào thân mật'
            }
          />
          <div className="admin-modal-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setImportOpen(false)}
            >
              {pick(lang, "Đóng", "Закрыть")}
            </button>
            <button
              type="submit"
              className="primary"
              disabled={busyAction || !importText.trim()}
            >
              {busyAction
                ? pick(lang, "Đang nhập…", "Импорт…")
                : pick(lang, "Nhập dữ liệu", "Импортировать")}
            </button>
          </div>
        </form>
      )}

      {canExamManage && audioOpen && (
        <section className="panel admin-card">
          <h3>
            {pick(
              lang,
              "Tải file nghe gốc (MP3 / WAV / OGG, tối đa 2 MB)",
              "Загрузить аудио (MP3 / WAV / OGG, до 2 МБ)",
            )}
          </h3>
          <label className="admin-field">
            <span>
              {pick(
                lang,
                "ID câu hỏi cần gắn (tùy chọn — để trống để lấy audioId)",
                "ID вопроса (необязательно)",
              )}
            </span>
            <input
              value={audioQuestionId}
              onChange={(e) => setAudioQuestionId(e.target.value)}
              placeholder="vd: q_..."
            />
          </label>
          <input
            type="file"
            accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,.mp3,.wav,.ogg"
            disabled={busyAction}
            onChange={handleAudioFileUpload}
          />
          {audioResult && (
            <div className="tiny">
              <p>
                <strong>audioId:</strong> <code>{audioResult.audioId}</code> (
                {Math.round(audioResult.size / 1024)} KB)
              </p>
              <audio controls preload="none" src={audioResult.url} />
            </div>
          )}
          <div className="admin-modal-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setAudioOpen(false)}
            >
              {pick(lang, "Đóng", "Закрыть")}
            </button>
          </div>
        </section>
      )}

      <AdminSearchCard
        open={showSearchCard}
        lang={lang}
        onSubmit={() => {
          setDebouncedSearch(liveSearch);
          setPage(0);
        }}
        onReset={resetAllFilters}
        extraActions={
          <button
            type="button"
            className="admin-btn-outline"
            disabled={loading || exporting}
            onClick={handleExportCsv}
          >
            {exporting
              ? pick(lang, "Đang xuất…", "Экспорт…")
              : pick(lang, "Xuất CSV", "Экспорт CSV")}
          </button>
        }
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            maxLength={120}
            value={liveSearch}
            onChange={(e) => setLiveSearch(e.target.value)}
            placeholder={
              section === "exams"
                ? pick(
                    lang,
                    "Tên bài tập, chủ đề, trình độ…",
                    "Название, тема, уровень…",
                  )
                : pick(
                    lang,
                    "Nội dung câu hỏi, đáp án, giải thích…",
                    "Текст вопроса, ответ…",
                  )
            }
          />
        </label>
        {section === "exams" ? (
          <>
            <label className="admin-horiz-field">
              <span>{pick(lang, "Trình độ", "Уровень")}</span>
              <select
                value={examAdv.level}
                onChange={(e) => {
                  setExamAdv((p) => ({ ...p, level: e.target.value }));
                  setPage(0);
                }}
              >
                <option value="">
                  {pick(lang, "-- Tất cả trình độ --", "-- Все уровни --")}
                </option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-horiz-field">
              <span>{pick(lang, "Nguồn tạo", "Источник")}</span>
              <select
                value={examAdv.origin}
                onChange={(e) => {
                  setExamAdv((p) => ({ ...p, origin: e.target.value }));
                  setPage(0);
                }}
              >
                <option value="all">
                  {pick(lang, "-- Tất cả nguồn --", "-- Все --")}
                </option>
                <option value="sample">
                  {pick(lang, "Bộ mẫu chuẩn", "Шаблон")}
                </option>
                <option value="admin">
                  {pick(lang, "Quản trị tạo", "Админ")}
                </option>
                <option value="ai">{pick(lang, "Sinh bởi AI", "ИИ")}</option>
              </select>
            </label>
            <label className="admin-horiz-field">
              <span>{pick(lang, "Trạng thái", "Статус")}</span>
              <select
                value={examAdv.state}
                onChange={(e) => {
                  setExamAdv((p) => ({ ...p, state: e.target.value }));
                  setPage(0);
                }}
              >
                <option value="all">
                  {pick(lang, "-- Tất cả --", "-- Все --")}
                </option>
                <option value="active">
                  {pick(lang, "Đang hiển thị", "Активные")}
                </option>
                <option value="archived">
                  {pick(lang, "Đã ẩn", "Скрытые")}
                </option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label className="admin-horiz-field">
              <span>{pick(lang, "Loại bài tập", "Тип задания")}</span>
              <select
                value={qAdv.type}
                onChange={(e) => {
                  setQAdv((p) => ({ ...p, type: e.target.value }));
                  setPage(0);
                }}
              >
                <option value="">
                  {pick(lang, "-- Tất cả loại --", "-- Все типы --")}
                </option>
                {Object.entries(exerciseTypes).map(([key, item]) => (
                  <option key={key} value={key}>
                    {exerciseTypeLabel(key, lang) || item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-horiz-field">
              <span>{pick(lang, "Trình độ", "Уровень")}</span>
              <select
                value={qAdv.level}
                onChange={(e) => {
                  setQAdv((p) => ({ ...p, level: e.target.value }));
                  setPage(0);
                }}
              >
                <option value="">
                  {pick(lang, "-- Tất cả trình độ --", "-- Все уровни --")}
                </option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </AdminSearchCard>

      {banner && (
        <div className="admin-alert is-success" role="status">
          {banner}
        </div>
      )}
      {loadError && (
        <div className="admin-alert is-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="admin-btn-link" onClick={loadData}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          {section === "exams" ? (
            <div
              className="admin-underline-tabs"
              role="tablist"
              aria-label={pick(lang, "Trạng thái bài tập", "Статус тестов")}
            >
              {[
                ["all", "Tất cả", "Все", tabCounts.all],
                ["active", "Đang hiển thị", "Активные", tabCounts.active],
                ["archived", "Đã ẩn", "Скрытые", tabCounts.archived],
              ].map(([id, vi, ru, count]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={examAdv.state === id}
                  className={`admin-underline-tab is-indigo${examAdv.state === id ? " active" : ""}`}
                  onClick={() => {
                    setExamAdv((p) => ({ ...p, state: id }));
                    setPage(0);
                  }}
                >
                  <span>{pick(lang, vi, ru)}</span>
                  <span className="admin-tab-count">{count}</span>
                </button>
              ))}
            </div>
          ) : (
            <div
              className="admin-underline-tabs"
              role="tablist"
              aria-label={pick(lang, "Nhóm câu hỏi nhanh", "Типы вопросов")}
            >
              {[
                ["", "Tất cả", "Все", data?.typeCounts?.all ?? 0],
                [
                  "choice",
                  "Trắc nghiệm",
                  "Тест",
                  data?.typeCounts?.choice ?? 0,
                ],
                [
                  "reading_choice",
                  "Đọc hiểu",
                  "Чтение",
                  data?.typeCounts?.reading_choice ?? 0,
                ],
                [
                  "translation",
                  "Dịch Việt → Nga",
                  "Перевод",
                  data?.typeCounts?.translation ?? 0,
                ],
                [
                  "writing",
                  "Viết tự luận",
                  "Письмо",
                  data?.typeCounts?.writing ?? 0,
                ],
                [
                  "listening_choice",
                  "Nghe hiểu",
                  "Аудирование",
                  data?.typeCounts?.listening_choice ?? 0,
                ],
              ].map(([id, vi, ru, count]) => (
                <button
                  key={id || "all"}
                  type="button"
                  role="tab"
                  aria-selected={qAdv.type === id}
                  className={`admin-underline-tab is-indigo${qAdv.type === id ? " active" : ""}`}
                  onClick={() => {
                    setQAdv((p) => ({ ...p, type: id }));
                    setPage(0);
                  }}
                >
                  <span>{pick(lang, vi, ru)}</span>
                  <span className="admin-tab-count">{count}</span>
                </button>
              ))}
            </div>
          )}

          <div className="admin-panel-top-right">
            {isSearching && (
              <span className="admin-live-spinner" aria-hidden="true" />
            )}
            {!showSearchCard && hasFilters && (
              <button
                type="button"
                className="admin-active-filter-chip"
                onClick={resetAllFilters}
              >
                {pick(
                  lang,
                  `Đang lọc (${activeFilterCount}) · Xóa`,
                  `Фильтр (${activeFilterCount}) ×`,
                )}
              </button>
            )}
            <label className="admin-sort-select">
              <span>{pick(lang, "Sắp xếp:", "Сортировка:")}</span>
              {section === "exams" ? (
                <select
                  value={examSort}
                  onChange={(e) => {
                    setExamSort(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="NEWEST">
                    {pick(lang, "Mới nhất", "Сначала новые")}
                  </option>
                  <option value="OLDEST">
                    {pick(lang, "Cũ nhất", "Сначала старые")}
                  </option>
                  <option value="TITLE_ASC">
                    {pick(lang, "Tiêu đề A-Z", "Название А-Я")}
                  </option>
                  <option value="LEVEL_ASC">
                    {pick(lang, "Trình độ A1→C2", "Уровень A1→C2")}
                  </option>
                  <option value="COUNT_DESC">
                    {pick(lang, "Số câu nhiều nhất", "Больше вопросов")}
                  </option>
                </select>
              ) : (
                <select
                  value={qSort}
                  onChange={(e) => {
                    setQSort(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="NEWEST">
                    {pick(lang, "Mới nhất", "Сначала новые")}
                  </option>
                  <option value="OLDEST">
                    {pick(lang, "Cũ nhất", "Сначала старые")}
                  </option>
                  <option value="PROMPT_ASC">
                    {pick(lang, "Nội dung A-Z", "По алфавиту")}
                  </option>
                  <option value="USED_DESC">
                    {pick(lang, "Dùng nhiều nhất", "Популярные")}
                  </option>
                </select>
              )}
            </label>
          </div>
        </div>

        {loading && !data ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải dữ liệu bài tập…", "Загрузка заданий…")}
          </div>
        ) : !rows.length ? (
          <div className="admin-empty-mini">
            <p>
              {pick(
                lang,
                section === "exams"
                  ? "Chưa có bộ bài tập phù hợp. Bạn có thể bấm «Nạp bộ đề mẫu» hoặc «+ Thêm bài tập»."
                  : "Không tìm thấy câu hỏi phù hợp.",
                "Записей не найдено.",
              )}
            </p>
          </div>
        ) : section === "exams" ? (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered">
              <thead>
                <tr>
                  <th className="admin-col-stt">STT</th>
                  <th>{pick(lang, "Tên bộ bài tập", "Название теста")}</th>
                  <th>{pick(lang, "Chủ đề", "Тема")}</th>
                  <th>{pick(lang, "Trình độ", "Уровень")}</th>
                  <th>{pick(lang, "Số câu", "Вопросов")}</th>
                  <th>{pick(lang, "Nguồn", "Источник")}</th>
                  <th>{pick(lang, "Trạng thái", "Статус")}</th>
                  <th>{pick(lang, "Ngày tạo", "Создан")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="admin-col-stt">
                      {page * pageSize + idx + 1}
                    </td>
                    <td>
                      <div className="admin-post-title-cell">
                        <strong>{row.title}</strong>
                        <small>{row.id}</small>
                      </div>
                    </td>
                    <td>{row.topic || "Tổng hợp"}</td>
                    <td>
                      <span className="admin-chip">{row.level}</span>
                    </td>
                    <td>
                      <strong>{row.count}</strong>
                    </td>
                    <td>
                      <OriginTag origin={row.origin} lang={lang} />
                    </td>
                    <td>
                      <span
                        className={`admin-status-pill ${row.archived ? "is-muted" : "is-success"}`}
                      >
                        {row.archived
                          ? pick(lang, "Đã ẩn", "Скрыт")
                          : pick(lang, "Đang hiển thị", "Активен")}
                      </span>
                    </td>
                    <td className="admin-nowrap">
                      {row.createdAt ? formatDate(row.createdAt, lang) : "—"}
                    </td>
                    <td className="admin-col-actions">
                      <div className="admin-row-menu-wrap">
                        <button
                          type="button"
                          className="admin-btn-outline is-sm"
                          disabled={busyAction}
                          onClick={() =>
                            setOpenMenuId((cur) =>
                              cur === row.id ? null : row.id,
                            )
                          }
                        >
                          {pick(lang, "Thao tác ▾", "Действия ▾")}
                        </button>
                        {openMenuId === row.id && (
                          <div className="admin-row-menu" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openExamDetail(row.id);
                              }}
                            >
                              {pick(
                                lang,
                                "Xem câu hỏi & chỉnh sửa",
                                "Вопросы и редактирование",
                              )}
                            </button>
                            {canExamManage && (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    toggleArchiveExam(row);
                                  }}
                                >
                                  {row.archived
                                    ? pick(lang, "Khôi phục đề", "Восстановить")
                                    : pick(lang, "Ẩn khỏi kho", "Скрыть")}
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="is-danger"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget({
                                      target: "exams",
                                      id: row.id,
                                      label: row.title,
                                    });
                                  }}
                                >
                                  {pick(lang, "Xóa bài tập", "Удалить тест")}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableFrame>
        ) : (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered">
              <thead>
                <tr>
                  <th className="admin-col-stt">STT</th>
                  <th>{pick(lang, "Câu hỏi", "Вопрос")}</th>
                  <th>{pick(lang, "Loại bài tập", "Тип")}</th>
                  <th>{pick(lang, "Đáp án chuẩn", "Ответ")}</th>
                  <th>{pick(lang, "Trình độ / Số đề", "Уровни / Тесты")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="admin-col-stt">
                      {page * pageSize + idx + 1}
                    </td>
                    <td>
                      <div className="admin-post-title-cell">
                        <strong>{row.prompt}</strong>
                        {row.context && (
                          <small lang="ru">
                            {row.context.length > 90
                              ? `${row.context.slice(0, 90)}…`
                              : row.context}
                          </small>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="admin-chip">
                        {exerciseTypeLabel(row.type, lang) || row.type}
                      </span>
                    </td>
                    <td lang="ru">{row.answer || "—"}</td>
                    <td>
                      <div className="admin-role-tags">
                        {(row.levels || []).map((l) => (
                          <span key={l} className="admin-chip">
                            {l}
                          </span>
                        ))}
                        <span className="admin-muted-note">
                          ({row.examCount || 0} {pick(lang, "đề", "тест.")})
                        </span>
                      </div>
                    </td>
                    <td className="admin-col-actions">
                      <div className="admin-row-menu-wrap">
                        <button
                          type="button"
                          className="admin-btn-outline is-sm"
                          onClick={() =>
                            setOpenMenuId((cur) =>
                              cur === row.id ? null : row.id,
                            )
                          }
                        >
                          {pick(lang, "Thao tác ▾", "Действия ▾")}
                        </button>
                        {openMenuId === row.id && (
                          <div className="admin-row-menu" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                setQDetail(row);
                              }}
                            >
                              {pick(lang, "Xem chi tiết", "Подробнее")}
                            </button>
                            {canExamManage && (
                              <button
                                type="button"
                                role="menuitem"
                                className="is-danger"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDeleteTarget({
                                    target: "questions",
                                    id: row.id,
                                    label: row.prompt,
                                  });
                                }}
                              >
                                {pick(lang, "Xóa câu hỏi", "Удалить")}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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
              itemLabel={
                section === "exams"
                  ? pick(lang, "bộ bài tập", "тестов")
                  : pick(lang, "câu hỏi", "вопросов")
              }
              hasMore={!!data.hasMore}
              disabled={loading}
              onChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
            />
          </div>
        )}
      </section>

      {examDetail && (
        <ExamDetailDialog
          exam={examDetail}
          canManage={canExamManage}
          api={api}
          lang={lang}
          onClose={() => setExamDetail(null)}
          onSaved={async (refreshDetailId) => {
            await loadData();
            if (refreshDetailId) await openExamDetail(refreshDetailId);
          }}
        />
      )}

      {createExamOpen && (
        <CreateExamDialog
          api={api}
          lang={lang}
          onClose={() => setCreateExamOpen(false)}
          onCreated={async () => {
            setBanner(
              pick(lang, "Đã tạo bộ bài tập mới.", "Новый тест создан."),
            );
            await loadData();
          }}
        />
      )}

      {createQOpen && (
        <CreateQuestionDialog
          api={api}
          lang={lang}
          onClose={() => setCreateQOpen(false)}
          onCreated={async () => {
            setBanner(
              pick(
                lang,
                "Đã lưu câu hỏi mới vào ngân hàng.",
                "Вопрос добавлен в банк.",
              ),
            );
            await loadData();
          }}
        />
      )}

      {qDetail && (
        <QuestionDetailDialog
          question={qDetail}
          lang={lang}
          onClose={() => setQDetail(null)}
        />
      )}

      {deleteTarget && (
        <div className="admin-modal-backdrop" role="presentation">
          <div
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-ex-title"
          >
            <h3 id="delete-ex-title">
              {deleteTarget.target === "exams"
                ? pick(lang, "Xóa bộ bài tập", "Удалить тест")
                : pick(lang, "Xóa câu hỏi", "Удалить вопрос")}
            </h3>
            <p>
              {pick(
                lang,
                `Bạn chắc chắn muốn xóa "${deleteTarget.label}"? Thao tác này không thể hoàn tác.`,
                `Удалить «${deleteTarget.label}»? Действие необратимо.`,
              )}
            </p>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={busyAction}
                onClick={() => setDeleteTarget(null)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                disabled={busyAction}
                onClick={confirmDelete}
              >
                {busyAction
                  ? pick(lang, "Đang xóa…", "Удаление…")
                  : pick(lang, "Xác nhận xóa", "Удалить")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
