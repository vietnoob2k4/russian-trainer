"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { formatDate, levels } from "@/lib/client/constants";
import { downloadCsv } from "@/lib/client/download-csv";
import { pick } from "@/lib/shared/i18n";
import { fold as foldText } from "@/lib/shared/text-match";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";
import { SubmissionGradeModal } from "./submission-grade-modal";

function ClassesWorkspaceInner() {
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get("tab") === "assignments" ? "assignments" : "classes";
  const { api, can, lang } = useTrainer();
  const canView = can("CLASS_VIEW");
  const canManageClass = can("CLASS_MANAGE");
  const canAssign = can("ASSIGNMENT_MANAGE");

  const [tab, setTab] = useState(initialTab);
  const [showSearch, setShowSearch] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [selectedClassFilter, setSelectedClassFilter] = useState("");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [classDialog, setClassDialog] = useState(null); // null | { mode: "create" | "edit", cls? }
  const [assignDialog, setAssignDialog] = useState(null); // null | { classId }
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [gradingTarget, setGradingTarget] = useState(null);

  const [studentsDir, setStudentsDir] = useState([]);
  const [examsDir, setExamsDir] = useState([]);
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    setTab(
      searchParams.get("tab") === "assignments" ? "assignments" : "classes",
    );
  }, [searchParams]);

  const loadClasses = useCallback(async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await api("/api/admin/classes", {
        action: "list",
        search: searchInput,
        level: levelFilter,
      });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, canView, levelFilter, searchInput]);

  useEffect(() => {
    const t = setTimeout(loadClasses, 180);
    return () => clearTimeout(t);
  }, [loadClasses]);

  const loadDirectories = useCallback(async () => {
    if (!canView) return;
    try {
      const [stRes, exRes] = await Promise.all([
        api("/api/admin/classes", { action: "students" }),
        api("/api/admin/classes", { action: "exams" }),
      ]);
      if (Array.isArray(stRes?.students)) setStudentsDir(stRes.students);
      if (Array.isArray(exRes?.exams)) setExamsDir(exRes.exams);
    } catch {
      /* Loaded lazily when dialogs open as well. */
    }
  }, [api, canView]);

  useEffect(() => {
    loadDirectories();
  }, [loadDirectories]);

  async function openClassDetail(clsId) {
    setDetailLoading(true);
    setError("");
    try {
      const res = await api("/api/admin/classes", {
        action: "detail",
        id: clsId,
      });
      setDetailData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSaveClass(payload) {
    setBusyAction(true);
    setError("");
    setBanner("");
    try {
      const isEdit = classDialog?.mode === "edit" && classDialog?.cls?.id;
      await api("/api/admin/classes", {
        action: isEdit ? "update" : "create",
        ...(isEdit ? { id: classDialog.cls.id } : {}),
        ...payload,
      });
      setBanner(
        isEdit
          ? pick(lang, "Đã cập nhật lớp học.", "Класс обновлён.")
          : pick(lang, "Đã tạo lớp học mới.", "Класс создан."),
      );
      setClassDialog(null);
      await loadClasses();
      if (detailData?.classroom?.id === classDialog?.cls?.id) {
        await openClassDetail(classDialog.cls.id);
      }
    } catch (err) {
      throw err;
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDeleteClass(cls) {
    if (
      !window.confirm(
        pick(
          lang,
          `Xóa lớp "${cls.name}" và các bài đã giao của lớp này?`,
          `Удалить класс «${cls.name}» и все его задания?`,
        ),
      )
    ) {
      return;
    }
    setBusyAction(true);
    setError("");
    setBanner("");
    try {
      await api("/api/admin/classes", { action: "delete", id: cls.id });
      setBanner(pick(lang, "Đã xóa lớp học.", "Класс удалён."));
      if (detailData?.classroom?.id === cls.id) setDetailData(null);
      await loadClasses();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleAssignExam(payload) {
    setBusyAction(true);
    setError("");
    setBanner("");
    try {
      await api("/api/admin/classes", {
        action: "assign",
        ...payload,
      });
      setBanner(
        pick(
          lang,
          "Đã giao bài tập cho lớp thành công.",
          "Задание назначено классу.",
        ),
      );
      setAssignDialog(null);
      await loadClasses();
      if (detailData?.classroom?.id === payload.classId) {
        await openClassDetail(payload.classId);
      }
    } catch (err) {
      throw err;
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRemoveAssignment(assignmentId, classId) {
    setBusyAction(true);
    setError("");
    try {
      await api("/api/admin/classes", {
        action: "remove-assignment",
        id: assignmentId,
      });
      setBanner(pick(lang, "Đã gỡ bài tập đã giao.", "Задание снято."));
      await loadClasses();
      if (detailData?.classroom?.id === classId) {
        await openClassDetail(classId);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleExportCsv(classId) {
    setBusyAction(true);
    setError("");
    try {
      const res = await api("/api/admin/classes", {
        action: "export",
        id: classId,
      });
      downloadCsv(res.csv, res.filename);
      setBanner(
        pick(
          lang,
          "Đã xuất bảng điểm lớp học ra CSV.",
          "Таблица оценок экспортирована в CSV.",
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  const rows = useMemo(() => data?.rows || [], [data?.rows]);
  const summary = data?.summary || {
    totalClasses: 0,
    totalStudents: 0,
    totalAssignments: 0,
  };

  const allAssignments = useMemo(() => {
    const q = foldText(searchInput);
    return rows
      .flatMap((cls) =>
        (cls.assignments || []).map((a) => ({
          ...a,
          className: cls.name,
          classLevel: cls.level,
          classStudentCount: cls.studentCount,
        })),
      )
      .filter((a) => {
        if (selectedClassFilter && a.classId !== selectedClassFilter)
          return false;
        if (levelFilter && a.level !== levelFilter) return false;
        if (q) {
          const hay = foldText(
            `${a.title} ${a.examTitle} ${a.className} ${a.instructions || ""}`,
          );
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime(),
      );
  }, [levelFilter, rows, searchInput, selectedClassFilter]);

  if (!canView) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>
          {pick(
            lang,
            "Không có quyền truy cập quản lý lớp học",
            "Нет доступа к управлению классами",
          )}
        </h1>
      </section>
    );
  }

  const activeFilterCount = [
    searchInput.trim(),
    levelFilter,
    selectedClassFilter,
  ].filter(Boolean).length;

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Lớp học & Giao bài tập", "Классы и задания")}
        badge={`${summary.totalClasses} ${pick(lang, "lớp", "классов")} · ${summary.totalStudents} ${pick(lang, "học viên", "учеников")}`}
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearch}
          onToggle={() => setShowSearch((v) => !v)}
          activeCount={activeFilterCount}
          lang={lang}
        />
        {canManageClass && (
          <button
            type="button"
            className="admin-btn-primary"
            onClick={() => setClassDialog({ mode: "create" })}
          >
            {pick(lang, "+ Tạo lớp học", "+ Новый класс")}
          </button>
        )}
        {canAssign && rows.length > 0 && (
          <button
            type="button"
            className="admin-btn-outline"
            onClick={() => setAssignDialog({ classId: rows[0]?.id || "" })}
          >
            {pick(lang, "+ Giao bài tập", "+ Выдать задание")}
          </button>
        )}
      </AdminListBar>

      <AdminSearchCard
        open={showSearch}
        lang={lang}
        onSubmit={loadClasses}
        onReset={() => {
          setSearchInput("");
          setLevelFilter("");
          setSelectedClassFilter("");
        }}
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={pick(
              lang,
              "Tên lớp, tên bài tập, mô tả…",
              "Название класса или задания…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Trình độ", "Уровень")}</span>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
          >
            <option value="">{pick(lang, "-- Tất cả --", "-- Все --")}</option>
            {levels.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </label>
        {tab === "assignments" && (
          <label className="admin-horiz-field">
            <span>{pick(lang, "Lớp học", "Класс")}</span>
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
            >
              <option value="">
                {pick(lang, "-- Tất cả lớp --", "-- Все классы --")}
              </option>
              {rows.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </AdminSearchCard>

      {banner && (
        <div className="admin-alert is-success" role="status">
          {banner}
        </div>
      )}
      {error && (
        <div className="admin-alert is-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="admin-btn-link"
            onClick={loadClasses}
          >
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          <div className="admin-underline-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "classes"}
              className={`admin-underline-tab${tab === "classes" ? " active" : ""}`}
              onClick={() => setTab("classes")}
            >
              <span>{pick(lang, "Danh sách lớp học", "Мои классы")}</span>
              <span className="admin-tab-count">{rows.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "assignments"}
              className={`admin-underline-tab${tab === "assignments" ? " active" : ""}`}
              onClick={() => setTab("assignments")}
            >
              <span>{pick(lang, "Bài tập đã giao", "Выданные задания")}</span>
              <span className="admin-tab-count">{allAssignments.length}</span>
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải dữ liệu lớp học…", "Загрузка классов…")}
          </div>
        ) : tab === "classes" ? (
          !rows.length ? (
            <div className="admin-empty-mini">
              <p>
                {pick(
                  lang,
                  "Chưa có lớp học nào. Hãy bấm “+ Tạo lớp học” để thêm học viên và bắt đầu giao bài.",
                  "Классов пока нет. Нажмите «+ Новый класс», чтобы добавить учеников.",
                )}
              </p>
            </div>
          ) : (
            <AdminTableFrame>
              <table className="admin-table admin-table-bordered">
                <thead>
                  <tr>
                    <th className="admin-col-stt">STT</th>
                    <th>{pick(lang, "Tên lớp học", "Название класса")}</th>
                    <th>{pick(lang, "Trình độ", "Уровень")}</th>
                    <th>{pick(lang, "Học viên", "Ученики")}</th>
                    <th>{pick(lang, "Bài đã giao", "Задания")}</th>
                    <th>{pick(lang, "Ngày tạo", "Создан")}</th>
                    <th className="admin-col-actions">
                      {pick(lang, "Thao tác", "Действия")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((cls, idx) => (
                    <tr key={cls.id}>
                      <td className="admin-col-stt">{idx + 1}</td>
                      <td>
                        <div className="admin-post-title-cell">
                          <strong>{cls.name}</strong>
                          {cls.description && <small>{cls.description}</small>}
                        </div>
                      </td>
                      <td>
                        <span className="admin-chip">{cls.level}</span>
                      </td>
                      <td>
                        <strong>{cls.studentCount}</strong>{" "}
                        {pick(lang, "học viên", "чел.")}
                      </td>
                      <td>
                        <strong>{cls.assignmentCount}</strong>{" "}
                        {pick(lang, "bài", "зад.")}
                      </td>
                      <td className="admin-nowrap">
                        {cls.createdAt ? formatDate(cls.createdAt, lang) : "—"}
                      </td>
                      <td className="admin-col-actions">
                        <div className="cls-row-actions">
                          <button
                            type="button"
                            className="admin-btn-outline is-sm"
                            onClick={() => openClassDetail(cls.id)}
                          >
                            {pick(lang, "Chi tiết & Nộp bài", "Прогресс")}
                          </button>
                          {canAssign && (
                            <button
                              type="button"
                              className="admin-btn-outline is-sm"
                              onClick={() =>
                                setAssignDialog({ classId: cls.id })
                              }
                            >
                              {pick(lang, "Giao bài", "Выдать")}
                            </button>
                          )}
                          {canManageClass && (
                            <>
                              <button
                                type="button"
                                className="admin-btn-outline is-sm"
                                onClick={() =>
                                  setClassDialog({ mode: "edit", cls })
                                }
                              >
                                {pick(lang, "Sửa lớp", "Изменить")}
                              </button>
                              <button
                                type="button"
                                className="admin-btn-outline is-sm is-danger"
                                disabled={busyAction}
                                onClick={() => handleDeleteClass(cls)}
                              >
                                {pick(lang, "Xóa", "Удалить")}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </AdminTableFrame>
          )
        ) : !allAssignments.length ? (
          <div className="admin-empty-mini">
            <p>
              {pick(
                lang,
                "Chưa có bài tập nào được giao.",
                "Назначенных заданий пока нет.",
              )}
            </p>
          </div>
        ) : (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered">
              <thead>
                <tr>
                  <th className="admin-col-stt">STT</th>
                  <th>{pick(lang, "Tên bài giao", "Задание")}</th>
                  <th>{pick(lang, "Lớp học", "Класс")}</th>
                  <th>{pick(lang, "Bộ đề gắn kết", "Тест")}</th>
                  <th>{pick(lang, "Hạn nộp", "Срок")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {allAssignments.map((a, idx) => (
                  <tr key={a.id}>
                    <td className="admin-col-stt">{idx + 1}</td>
                    <td>
                      <div className="admin-post-title-cell">
                        <strong>{a.title}</strong>
                        {a.instructions && <small>{a.instructions}</small>}
                      </div>
                    </td>
                    <td>
                      <span className="admin-chip">{a.classLevel}</span>{" "}
                      {a.className}
                    </td>
                    <td>
                      <div className="admin-post-title-cell">
                        <strong>{a.examTitle}</strong>
                        <small>
                          {a.level} · {a.questionCount}{" "}
                          {pick(lang, "câu", "вопр.")}
                        </small>
                      </div>
                    </td>
                    <td className="admin-nowrap">
                      {a.dueAt || pick(lang, "Không giới hạn", "Без срока")}
                    </td>
                    <td className="admin-col-actions">
                      <div className="cls-row-actions">
                        <button
                          type="button"
                          className="admin-btn-outline is-sm"
                          onClick={() => openClassDetail(a.classId)}
                        >
                          {pick(lang, "Xem bài nộp", "Сдача учеников")}
                        </button>
                        {canAssign && (
                          <button
                            type="button"
                            className="admin-btn-outline is-sm is-danger"
                            disabled={busyAction}
                            onClick={() =>
                              handleRemoveAssignment(a.id, a.classId)
                            }
                          >
                            {pick(lang, "Gỡ bài", "Снять")}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableFrame>
        )}
      </section>

      {classDialog && (
        <ClassFormDialog
          mode={classDialog.mode}
          initialClass={classDialog.cls}
          studentsDir={studentsDir}
          busy={busyAction}
          lang={lang}
          onClose={() => setClassDialog(null)}
          onSubmit={handleSaveClass}
        />
      )}

      {assignDialog && (
        <AssignExamDialog
          classes={rows}
          initialClassId={assignDialog.classId}
          examsDir={examsDir}
          busy={busyAction}
          lang={lang}
          onClose={() => setAssignDialog(null)}
          onSubmit={handleAssignExam}
        />
      )}

      {(detailLoading || detailData) && (
        <ClassDetailModal
          loading={detailLoading}
          detail={detailData}
          canAssign={canAssign}
          busy={busyAction}
          lang={lang}
          onClose={() => setDetailData(null)}
          onAssign={(classId) => setAssignDialog({ classId })}
          onRemoveAssignment={handleRemoveAssignment}
          onExportCsv={handleExportCsv}
          onOpenSubmission={(target) => setGradingTarget(target)}
        />
      )}

      {gradingTarget && (
        <SubmissionGradeModal
          api={api}
          classId={gradingTarget.classId}
          studentId={gradingTarget.studentId}
          attemptId={gradingTarget.attemptId}
          canGrade={canAssign}
          lang={lang}
          onClose={() => setGradingTarget(null)}
          onSaved={async () => {
            setBanner(
              pick(
                lang,
                "Đã lưu điểm và gửi thông báo cho học viên.",
                "Оценка сохранена, ученику отправлено уведомление.",
              ),
            );
            const clsId = gradingTarget.classId;
            setGradingTarget(null);
            await openClassDetail(clsId);
          }}
        />
      )}
    </div>
  );
}

function ClassFormDialog({
  mode,
  initialClass,
  studentsDir,
  busy,
  lang,
  onClose,
  onSubmit,
}) {
  const [name, setName] = useState(initialClass?.name || "");
  const [level, setLevel] = useState(initialClass?.level || "A1");
  const [description, setDescription] = useState(
    initialClass?.description || "",
  );
  const [leaderboardVisible, setLeaderboardVisible] = useState(
    initialClass?.leaderboardVisible !== false,
  );
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(initialClass?.studentIds || []),
  );
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const filteredStudents = useMemo(() => {
    const q = foldText(search);
    return studentsDir.filter((s) =>
      q ? foldText(`${s.username} ${s.fullName}`).includes(q) : true,
    );
  }, [search, studentsDir]);

  function toggleStudent(id) {
    setSelectedIds((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await onSubmit({
        name: name.trim(),
        level,
        description: description.trim(),
        leaderboardVisible,
        studentIds: [...selectedIds],
      });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cls-form-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "QUẢN LÝ LỚP HỌC", "КЛАСС")}
            </span>
            <h3 id="cls-form-title">
              {mode === "edit"
                ? pick(lang, "Chỉnh sửa lớp học", "Редактировать класс")
                : pick(lang, "Tạo lớp học mới", "Создать класс")}
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        <form className="fb-compose-form" onSubmit={handleFormSubmit}>
          <div className="fb-two-cols">
            <label className="admin-field">
              <span>{pick(lang, "Tên lớp học *", "Название класса *")}</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={pick(
                  lang,
                  "Ví dụ: Lớp Tiếng Nga A1 - Sáng T2/T4",
                  "Например: Группа А1 — утренняя",
                )}
              />
            </label>
            <label className="admin-field">
              <span>{pick(lang, "Trình độ lớp", "Уровень")}</span>
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                {levels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="admin-field">
            <span>{pick(lang, "Mô tả / Ghi chú", "Описание")}</span>
            <textarea
              rows={2}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={pick(
                lang,
                "Lịch học, mục tiêu tuần hoặc ghi chú cho học viên…",
                "Расписание или заметки к классу…",
              )}
            />
          </label>

          <label className="cls-checkbox-row">
            <input
              type="checkbox"
              checked={leaderboardVisible}
              onChange={(e) => setLeaderboardVisible(e.target.checked)}
            />
            <span>
              {pick(
                lang,
                "Hiển thị bảng xếp hạng tuần cho học viên trong lớp",
                "Показывать недельный рейтинг ученикам",
              )}
            </span>
          </label>

          <div className="cls-picker-box">
            <div className="cls-picker-head">
              <strong>
                {pick(
                  lang,
                  `Học viên trong lớp (${selectedIds.size} đã chọn)`,
                  `Ученики в классе (${selectedIds.size})`,
                )}
              </strong>
              <input
                type="search"
                className="fb-history-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={pick(
                  lang,
                  "Tìm tên hoặc tài khoản học viên…",
                  "Поиск ученика…",
                )}
              />
            </div>
            <div className="cls-student-grid">
              {!filteredStudents.length ? (
                <p className="admin-muted-note">
                  {pick(
                    lang,
                    "Không tìm thấy học viên phù hợp.",
                    "Ученики не найдены.",
                  )}
                </p>
              ) : (
                filteredStudents.map((st) => (
                  <label key={st.id} className="admin-perm-op-item">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(st.id)}
                      onChange={() => toggleStudent(st.id)}
                    />
                    <span>
                      <strong>{st.fullName || st.username}</strong>
                      <small>@{st.username}</small>
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          {error && (
            <div className="admin-alert is-error" role="alert">
              {error}
            </div>
          )}

          <div className="admin-modal-actions">
            <button
              type="button"
              className="admin-btn-outline"
              disabled={busy}
              onClick={onClose}
            >
              {pick(lang, "Hủy", "Отмена")}
            </button>
            <button type="submit" className="admin-btn-primary" disabled={busy}>
              {busy
                ? pick(lang, "Đang lưu…", "Сохраняем…")
                : mode === "edit"
                  ? pick(lang, "Lưu thay đổi", "Сохранить")
                  : pick(lang, "Tạo lớp học", "Создать класс")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AssignExamDialog({
  classes,
  initialClassId,
  examsDir,
  busy,
  lang,
  onClose,
  onSubmit,
}) {
  const [classId, setClassId] = useState(
    initialClassId || classes[0]?.id || "",
  );
  const [examFilter, setExamFilter] = useState("");
  const [examId, setExamId] = useState(examsDir[0]?.id || "");
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState(0);
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState("");

  const filteredExams = useMemo(() => {
    const q = foldText(examFilter);
    return examsDir.filter((ex) =>
      q ? foldText(`${ex.title} ${ex.level} ${ex.profile}`).includes(q) : true,
    );
  }, [examFilter, examsDir]);

  useEffect(() => {
    if (!examId && filteredExams[0]?.id) {
      setExamId(filteredExams[0].id);
    }
  }, [examId, filteredExams]);

  async function handleFormSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await onSubmit({
        classId,
        examId,
        title: title.trim(),
        dueAt,
        timeLimitMinutes,
        maxAttempts,
        instructions: instructions.trim(),
      });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-exam-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "GIAO BÀI TẬP CHO LỚP", "ВЫДАТЬ ЗАДАНИЕ")}
            </span>
            <h3 id="assign-exam-title">
              {pick(lang, "Giao đề luyện tập", "Назначить тест классу")}
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        <form className="fb-compose-form" onSubmit={handleFormSubmit}>
          <div className="fb-two-cols">
            <label className="admin-field">
              <span>{pick(lang, "Lớp nhận bài *", "Класс *")}</span>
              <select
                required
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.level} · {cls.studentCount}{" "}
                    {pick(lang, "HV", "уч.")})
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-field">
              <span>
                {pick(
                  lang,
                  "Hạn hoàn thành (không bắt buộc)",
                  "Срок сдачи (необязательно)",
                )}
              </span>
              <input
                type="date"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </label>
          </div>

          <div className="fb-two-cols">
            <label className="admin-field">
              <span>
                {pick(
                  lang,
                  "Thời gian làm bài (chế độ Thi)",
                  "Лимит времени (экзамен)",
                )}
              </span>
              <select
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
              >
                {[
                  [0, pick(lang, "Không giới hạn", "Без ограничения")],
                  [10, pick(lang, "10 phút", "10 минут")],
                  [20, pick(lang, "20 phút", "20 минут")],
                  [30, pick(lang, "30 phút", "30 минут")],
                  [45, pick(lang, "45 phút", "45 минут")],
                  [60, pick(lang, "60 phút", "60 минут")],
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-field">
              <span>
                {pick(lang, "Số lượt làm tối đa", "Максимум попыток")}
              </span>
              <select
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Number(e.target.value))}
              >
                {[
                  [0, pick(lang, "Không giới hạn", "Без ограничения")],
                  [1, pick(lang, "1 lượt", "1 попытка")],
                  [2, pick(lang, "2 lượt", "2 попытки")],
                  [3, pick(lang, "3 lượt", "3 попытки")],
                  [5, pick(lang, "5 lượt", "5 попыток")],
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="admin-field">
            <span>
              {pick(lang, "Tìm & Chọn bộ đề bài tập *", "Выберите тест *")}
            </span>
            <input
              type="search"
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              placeholder={pick(
                lang,
                "Lọc theo tên đề hoặc trình độ (A1–C2)…",
                "Фильтр по названию или уровню…",
              )}
            />
            <select
              required
              value={examId}
              onChange={(e) => setExamId(e.target.value)}
            >
              {!filteredExams.length ? (
                <option value="">
                  {pick(
                    lang,
                    "-- Chưa có bộ đề trong kho --",
                    "-- Нет доступных тестов --",
                  )}
                </option>
              ) : (
                filteredExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    [{ex.level}] {ex.title} ({ex.count}{" "}
                    {pick(lang, "câu", "вопр.")})
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="admin-field">
            <span>
              {pick(
                lang,
                "Tiêu đề bài giao (để trống sẽ lấy theo tên đề)",
                "Название задания (по умолчанию как у теста)",
              )}
            </span>
            <input
              type="text"
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={pick(
                lang,
                "Ví dụ: Bài tập về nhà tuần 3 - Cách 2",
                "Например: Домашнее задание №3",
              )}
            />
          </label>

          <label className="admin-field">
            <span>
              {pick(lang, "Dặn dò của giáo viên", "Инструкция преподавателя")}
            </span>
            <textarea
              rows={2}
              maxLength={500}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={pick(
                lang,
                "Lưu ý làm bài, phần trọng tâm cần ôn tập…",
                "На что обратить внимание при выполнении…",
              )}
            />
          </label>

          {error && (
            <div className="admin-alert is-error" role="alert">
              {error}
            </div>
          )}

          <div className="admin-modal-actions">
            <button
              type="button"
              className="admin-btn-outline"
              disabled={busy}
              onClick={onClose}
            >
              {pick(lang, "Hủy", "Отмена")}
            </button>
            <button
              type="submit"
              className="admin-btn-primary"
              disabled={busy || !examId || !classId}
            >
              {busy
                ? pick(lang, "Đang giao bài…", "Назначаем…")
                : pick(lang, "Xác nhận giao bài", "Выдать задание")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ClassDetailModal({
  loading,
  detail,
  canAssign,
  busy,
  lang,
  onClose,
  onAssign,
  onRemoveAssignment,
  onExportCsv,
  onOpenSubmission,
}) {
  const cls = detail?.classroom;
  const students = detail?.students || [];
  const assignments = detail?.assignments || [];
  const { api } = useTrainer();
  const [report, setReport] = useState(null);
  const [reportBusy, setReportBusy] = useState(false);

  async function loadReport() {
    if (!cls) return;
    setReportBusy(true);
    try {
      const res = await api("/api/admin/classes", {
        action: "report",
        id: cls.id,
      });
      setReport(res);
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cls-detail-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "TIẾN ĐỘ LỚP HỌC", "ПРОГРЕСС КЛАССА")}
            </span>
            <h3 id="cls-detail-title">
              {cls?.name || pick(lang, "Đang tải…", "Загрузка…")}
            </h3>
          </div>
          <div className="cls-row-actions">
            {cls && (
              <button
                type="button"
                className="admin-btn-outline is-sm"
                disabled={reportBusy}
                onClick={loadReport}
              >
                {reportBusy
                  ? pick(lang, "Đang tính…", "Расчёт…")
                  : pick(lang, "📊 Báo cáo tuần", "📊 Отчёт за неделю")}
              </button>
            )}
            {cls && (
              <button
                type="button"
                className="admin-btn-outline is-sm"
                disabled={busy}
                onClick={() => onExportCsv(cls.id)}
              >
                {pick(lang, "↓ Xuất bảng điểm CSV", "↓ Экспорт CSV")}
              </button>
            )}
            {canAssign && cls && (
              <button
                type="button"
                className="admin-btn-primary is-sm"
                onClick={() => onAssign(cls.id)}
              >
                {pick(lang, "+ Giao bài cho lớp", "+ Выдать задание")}
              </button>
            )}
            <button
              type="button"
              className="admin-btn-outline is-sm"
              onClick={onClose}
            >
              {pick(lang, "Đóng", "Закрыть")}
            </button>
          </div>
        </div>

        {loading || !cls ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải chi tiết lớp…", "Загрузка…")}
          </div>
        ) : (
          <div className="cls-detail-stack">
            <div className="admin-detail-banner">
              <div className="admin-detail-identity">
                <strong>
                  {cls.name} · <span className="admin-chip">{cls.level}</span>
                </strong>
                <span className="admin-detail-sub">
                  <span>
                    {students.length} {pick(lang, "học viên", "учеников")}
                  </span>
                  <span>·</span>
                  <span>
                    {assignments.length}{" "}
                    {pick(lang, "bài tập đã giao", "заданий")}
                  </span>
                </span>
              </div>
            </div>

            {report && (
              <section className="panel cls-report-card">
                <div className="blog-card-meta">
                  <strong>
                    {pick(
                      lang,
                      "Báo cáo tuần (7 ngày gần nhất)",
                      "Отчёт за 7 дней",
                    )}
                  </strong>
                  <span className="tiny">
                    {pick(
                      lang,
                      `Hoạt động: ${report.active7d}/${report.totalStudents} · ${report.attempts7d} bài · TB: ${report.avgScore7d ?? "—"}/100`,
                      `Активны: ${report.active7d}/${report.totalStudents} · Попыток: ${report.attempts7d} · Ср. балл: ${report.avgScore7d ?? "—"}/100`,
                    )}
                  </span>
                </div>
                {report.leaderboard?.length > 0 && (
                  <ol className="cls-leaderboard-list">
                    {report.leaderboard.slice(0, 10).map((row, idx) => (
                      <li key={row.studentId}>
                        <span>
                          <strong>#{idx + 1}</strong> {row.name}
                        </span>
                        <span className="tiny">
                          {row.attempts7d} {pick(lang, "bài", "поп.")} ·{" "}
                          {row.avgScore7d ?? "—"}/100
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}

            {!assignments.length ? (
              <p className="admin-muted-note">
                {pick(
                  lang,
                  "Lớp chưa được giao bài tập nào.",
                  "Этому классу ещё не выданы задания.",
                )}
              </p>
            ) : (
              assignments.map((a) => (
                <article key={a.id} className="fb-history-item">
                  <div className="fb-history-top">
                    <div>
                      <strong>{a.title}</strong>
                      <div className="admin-muted-note">
                        {a.examTitle} ({a.level} · {a.questionCount}{" "}
                        {pick(lang, "câu", "вопр.")})
                        {a.dueAt
                          ? ` · ${pick(lang, "Hạn:", "Срок:")} ${a.dueAt}`
                          : ""}
                        {a.timeLimitMinutes > 0
                          ? ` · ◷ ${a.timeLimitMinutes} ${pick(lang, "phút", "мин")}`
                          : ""}
                        {a.maxAttempts > 0
                          ? ` · ${pick(lang, `Tối đa ${a.maxAttempts} lượt`, `До ${a.maxAttempts} поп.`)}`
                          : ""}
                      </div>
                    </div>
                    <div className="cls-row-actions">
                      {a.pendingReviewCount > 0 && (
                        <span className="admin-status-pill is-warning">
                          {pick(
                            lang,
                            `${a.pendingReviewCount} bài chờ chấm`,
                            `${a.pendingReviewCount} на проверке`,
                          )}
                        </span>
                      )}
                      <span className="admin-status-pill is-success">
                        {a.completedCount}/{a.totalStudents}{" "}
                        {pick(lang, "đã nộp", "сдали")}
                      </span>
                      {canAssign && (
                        <button
                          type="button"
                          className="admin-btn-outline is-sm is-danger"
                          disabled={busy}
                          onClick={() => onRemoveAssignment(a.id, cls.id)}
                        >
                          {pick(lang, "Gỡ", "Снять")}
                        </button>
                      )}
                    </div>
                  </div>
                  {a.submissions?.length > 0 && (
                    <div className="cls-submissions-grid">
                      {a.submissions.map((sub) =>
                        sub.completed && sub.latestAttemptId ? (
                          <button
                            key={sub.studentId}
                            type="button"
                            className="cls-sub-pill is-clickable"
                            onClick={() =>
                              onOpenSubmission({
                                classId: cls.id,
                                studentId: sub.studentId,
                                attemptId: sub.latestAttemptId,
                              })
                            }
                          >
                            <span>{sub.fullName || `@${sub.username}`}</span>
                            <strong
                              className={
                                sub.pendingReview > 0 ? "is-review" : "is-done"
                              }
                            >
                              {sub.pendingReview > 0
                                ? pick(
                                    lang,
                                    `Chờ chấm (${sub.pendingReview})`,
                                    `Проверить (${sub.pendingReview})`,
                                  )
                                : `${sub.score ?? 0}%${sub.gradedByTeacher ? " ✓" : ""}`}
                            </strong>
                          </button>
                        ) : (
                          <div key={sub.studentId} className="cls-sub-pill">
                            <span>{sub.fullName || `@${sub.username}`}</span>
                            <strong className="is-pending">
                              {pick(lang, "Chưa nộp", "Не сдано")}
                            </strong>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminClassesScreen() {
  return (
    <Suspense fallback={null}>
      <ClassesWorkspaceInner />
    </Suspense>
  );
}
