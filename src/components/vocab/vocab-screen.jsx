"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { speakRussian } from "@/lib/client/speech";
import { levels } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { formatIntervalLabel } from "@/lib/shared/sm2";
import { RussianDrillsPanel } from "./russian-drills-panel";

const RATINGS = [
  [1, "Quên", "Снова", "is-again"],
  [3, "Khó", "Трудно", "is-hard"],
  [4, "Tốt", "Хорошо", "is-good"],
  [5, "Dễ", "Легко", "is-easy"],
];

export function VocabScreen() {
  const searchParams = useSearchParams();
  const urlTab = searchParams.get("tab");
  const { connected, databaseSettings, api, notify, lang } = useTrainer();
  const [tab, setTab] = useState(
    urlTab === "drills" || urlTab === "list" ? urlTab : "review",
  ); // review | list | drills

  useEffect(() => {
    if (urlTab === "drills" || urlTab === "list" || urlTab === "review") {
      setTab(urlTab);
    }
  }, [urlTab]);
  const [cards, setCards] = useState([]);
  const [dueCards, setDueCards] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    due: 0,
    mastered: 0,
    learning: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [flipped, setFlipped] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [form, setForm] = useState({
    word: "",
    meaning: "",
    phonetic: "",
    example: "",
    level: "A1",
    note: "",
  });

  const loadAll = useCallback(async () => {
    if (!connected) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [allRes, dueRes] = await Promise.all([
        api("/api/vocab", {
          action: "list",
          search,
          level: levelFilter,
        }),
        api("/api/vocab", { action: "list", dueOnly: true }),
      ]);
      setCards(allRes.cards || []);
      setDueCards(dueRes.cards || []);
      setSummary(
        allRes.summary || { total: 0, due: 0, mastered: 0, learning: 0 },
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, connected, levelFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadAll, 150);
    return () => clearTimeout(t);
  }, [loadAll]);

  const activeCard = dueCards[0] || null;

  const handleReview = useCallback(
    async (quality) => {
      if (!activeCard || reviewing) return;
      setReviewing(true);
      setError("");
      try {
        await api("/api/vocab", {
          action: "review",
          id: activeCard.id,
          quality,
        });
        setFlipped(false);
        await loadAll();
      } catch (err) {
        setError(err.message);
      } finally {
        setReviewing(false);
      }
    },
    [activeCard, api, loadAll, reviewing],
  );

  useEffect(() => {
    if (tab !== "review" || !activeCard) return;
    function onKey(e) {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)) return;
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (flipped) {
        if (e.key === "1") void handleReview(1);
        else if (e.key === "2") void handleReview(3);
        else if (e.key === "3") void handleReview(4);
        else if (e.key === "4") void handleReview(5);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, activeCard, flipped, handleReview]);

  async function handleAdd(payload) {
    setError("");
    const res = await api("/api/vocab", { action: "add", ...payload });
    notify?.(
      res.existed
        ? pick(lang, "Từ này đã có sẵn trong sổ từ.", "Слово уже в словаре.")
        : pick(lang, "Đã lưu vào sổ từ vựng!", "Сохранено в словарь!"),
    );
    await loadAll();
    return res;
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    try {
      await handleAdd(form);
      setForm({
        word: "",
        meaning: "",
        phonetic: "",
        example: "",
        level: "A1",
        note: "",
      });
      setShowAdd(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      await api("/api/vocab", { action: "delete", id });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleExportCsv() {
    setError("");
    try {
      const res = await api("/api/vocab", { action: "export" });
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename || "russo-vocab-anki.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify?.(
        pick(
          lang,
          `Đã xuất ${res.count} từ ra CSV chuẩn Anki.`,
          `Экспортировано слов (Anki CSV): ${res.count}.`,
        ),
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleImportSubmit(e) {
    e.preventDefault();
    if (!importText.trim() || importing) return;
    setImporting(true);
    setError("");
    try {
      const res = await api("/api/vocab", {
        action: "import",
        text: importText,
      });
      notify?.(
        pick(
          lang,
          `Đã nhập ${res.imported} từ mới (bỏ qua ${res.skipped} trùng/lỗi).`,
          `Импортировано: ${res.imported} (пропущено: ${res.skipped}).`,
        ),
      );
      setImportText("");
      setShowImport(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImportText(String(reader.result || ""));
    reader.readAsText(file, "utf-8");
  }

  return (
    <div className="admin-page-stack">
      <div className="vocab-head-row">
        <div>
          <div className="eyebrow">
            {pick(
              lang,
              "LẶP LẠI NGẮT QUÃNG (SM-2) & DRILL",
              "ИНТЕРВАЛЬНОЕ ПОВТОРЕНИЕ И ТРЕНАЖЁРЫ",
            )}
          </div>
          <h1 className="vocab-title">
            {pick(lang, "Sổ từ vựng & ", "Словарь и ")}
            <em>{pick(lang, "Drill tiếng Nga.", "тренажёры.")}</em>
          </h1>
        </div>
        {connected && (
          <div className="vocab-head-actions">
            <button
              type="button"
              className="secondary"
              onClick={handleExportCsv}
            >
              {pick(lang, "↓ Xuất Anki CSV", "↓ Экспорт CSV")}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setTab("list");
                setShowAdd(false);
                setShowImport((v) => !v);
              }}
            >
              {pick(lang, "↑ Nhập CSV/Anki", "↑ Импорт CSV")}
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                setTab("list");
                setShowImport(false);
                setShowAdd((v) => !v);
              }}
            >
              {showAdd
                ? pick(lang, "Đóng form thêm", "Скрыть форму")
                : pick(lang, "+ Thêm từ mới", "+ Новое слово")}
            </button>
          </div>
        )}
      </div>

      <section className="dash-kpis vocab-kpis">
        <article className="stat">
          <span className="stat-icon">▤</span>
          <div>
            <strong>{summary.total}</strong>
            <small>{pick(lang, "Tổng số từ", "Всего слов")}</small>
          </div>
        </article>
        <article className="stat dash-stat-streak">
          <span className="stat-icon">⏰</span>
          <div>
            <strong>{summary.due}</strong>
            <small>{pick(lang, "Cần ôn hôm nay", "К повторению")}</small>
          </div>
        </article>
        <article className="stat">
          <span className="stat-icon">✎</span>
          <div>
            <strong>{summary.learning}</strong>
            <small>{pick(lang, "Đang học", "В процессе")}</small>
          </div>
        </article>
        <article className="stat">
          <span className="stat-icon">✓</span>
          <div>
            <strong>{summary.mastered}</strong>
            <small>{pick(lang, "Đã nhớ vững", "Выучено")}</small>
          </div>
        </article>
      </section>

      <div className="admin-underline-tabs" role="tablist">
        {[
          ["review", "Flashcard SRS", "Карточки SRS", summary.due],
          ["list", "Sổ từ vựng", "Все слова", summary.total],
          ["drills", "Drill tiếng Nga", "Тренажёры", 3],
        ].map(([id, vi, ru, count]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`admin-underline-tab${tab === id ? " active" : ""}`}
            onClick={() => setTab(id)}
          >
            <span>{pick(lang, vi, ru)}</span>
            <span className="admin-tab-count">{count}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {tab === "drills" ? (
        <RussianDrillsPanel
          lang={lang}
          onSaveWord={connected ? handleAdd : null}
        />
      ) : !connected ? (
        <section className="panel empty">
          <h2>
            {pick(
              lang,
              "Kết nối MongoDB để lưu sổ từ vựng cá nhân",
              "Подключите MongoDB для личного словаря",
            )}
          </h2>
          <p>
            {pick(
              lang,
              "Bạn vẫn có thể dùng ngay tab “Drill tiếng Nga” (trọng âm, 6 cách, thể động từ) mà không cần kết nối DB.",
              "Тренажёры (ударение, падежи, вид глагола) доступны прямо сейчас без БД.",
            )}
          </p>
          <div className="result-actions">
            <button
              type="button"
              className="primary"
              onClick={databaseSettings}
            >
              {pick(lang, "Kết nối MongoDB", "Подключить MongoDB")}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setTab("drills")}
            >
              {pick(lang, "Mở Drill tiếng Nga →", "Открыть тренажёры →")}
            </button>
          </div>
        </section>
      ) : tab === "review" ? (
        loading && !dueCards.length ? (
          <section className="panel empty" aria-busy="true">
            <p>{pick(lang, "Đang tải thẻ ôn tập…", "Загружаем карточки…")}</p>
          </section>
        ) : !activeCard ? (
          <section className="panel empty">
            <h2>
              {summary.total === 0
                ? pick(
                    lang,
                    "Sổ từ của bạn chưa có từ nào",
                    "В словаре пока нет слов",
                  )
                : pick(
                    lang,
                    "Tuyệt vời! Bạn đã ôn hết từ đến hạn hôm nay",
                    "Отлично! Все слова на сегодня повторены",
                  )}
            </h2>
            <p>
              {pick(
                lang,
                "Bạn có thể lưu từ mới ngay từ Blog (tab Từ mới), từ Drill trọng âm, hoặc tự thêm từ vào sổ.",
                "Сохраняйте слова из блога, тренажёров или добавляйте вручную.",
              )}
            </p>
            <div className="result-actions">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setTab("list");
                  setShowAdd(true);
                }}
              >
                {pick(lang, "+ Thêm từ mới", "+ Добавить слово")}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setTab("drills")}
              >
                {pick(lang, "Luyện Drill tiếng Nga →", "К тренажёрам →")}
              </button>
            </div>
          </section>
        ) : (
          <section className="srs-stage">
            <div
              className={`panel srs-card${flipped ? " is-flipped" : ""}`}
              role="button"
              tabIndex={0}
              onClick={() => setFlipped((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setFlipped((v) => !v);
              }}
            >
              <div className="review-head">
                <span className="badge">{activeCard.level}</span>
                <span className="tiny">
                  {pick(
                    lang,
                    `Còn ${dueCards.length} từ cần ôn`,
                    `Осталось: ${dueCards.length}`,
                  )}
                </span>
              </div>
              <div className="srs-word" lang="ru">
                {activeCard.word}
              </div>
              {activeCard.phonetic && (
                <div className="srs-phonetic">{activeCard.phonetic}</div>
              )}
              <button
                type="button"
                className="blog-speak-chip srs-speak"
                onClick={(e) => {
                  e.stopPropagation();
                  speakRussian(activeCard.word.replace(/\u0301/g, ""));
                }}
              >
                🔊 {pick(lang, "Nghe phát âm", "Звук")}
              </button>
              {flipped ? (
                <div className="srs-back">
                  <div className="srs-meaning">{activeCard.meaning}</div>
                  {activeCard.example && (
                    <p className="srs-example" lang="ru">
                      {activeCard.example}
                    </p>
                  )}
                  {activeCard.note && (
                    <p className="tiny srs-note">{activeCard.note}</p>
                  )}
                </div>
              ) : (
                <p className="tiny srs-hint">
                  {pick(
                    lang,
                    "Bấm vào thẻ (hoặc phím Space) để xem nghĩa",
                    "Нажмите на карточку (или Space), чтобы открыть перевод",
                  )}
                </p>
              )}
            </div>

            {flipped && (
              <div className="srs-ratings">
                {RATINGS.map(([quality, vi, ru, cls], i) => (
                  <button
                    key={quality}
                    type="button"
                    disabled={reviewing}
                    className={`srs-rate-btn ${cls}`}
                    onClick={() => handleReview(quality)}
                  >
                    <strong>
                      {pick(lang, vi, ru)} ({i + 1})
                    </strong>
                    <small>
                      {formatIntervalLabel(activeCard, quality, lang)}
                    </small>
                  </button>
                ))}
              </div>
            )}
          </section>
        )
      ) : (
        <div className="admin-page-stack">
          {showImport && (
            <form
              className="panel vocab-add-form"
              onSubmit={handleImportSubmit}
            >
              <p className="tiny">
                {pick(
                  lang,
                  "Hỗ trợ CSV/TSV Anki (cột: word, meaning, phonetic, example, level, note, tag) hoặc JSON array. Tự động bỏ qua từ trùng.",
                  "Поддерживается CSV/TSV Anki или JSON-массив. Дубликаты пропускаются автоматически.",
                )}
              </p>
              <input
                type="file"
                accept=".csv,.tsv,.txt,.json"
                onChange={handleImportFile}
              />
              <textarea
                rows={5}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={"привет,xin chào,/privet/,Привет!,A1"}
              />
              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowImport(false)}
                >
                  {pick(lang, "Hủy", "Отмена")}
                </button>
                <button
                  type="submit"
                  className="primary"
                  disabled={importing || !importText.trim()}
                >
                  {importing
                    ? pick(lang, "Đang nhập…", "Импорт…")
                    : pick(lang, "Nhập từ vựng", "Импортировать")}
                </button>
              </div>
            </form>
          )}
          {showAdd && (
            <form className="panel vocab-add-form" onSubmit={handleFormSubmit}>
              <div className="fb-two-cols">
                <label className="admin-field">
                  <span>{pick(lang, "Từ tiếng Nga *", "Русское слово *")}</span>
                  <input
                    required
                    maxLength={120}
                    lang="ru"
                    value={form.word}
                    onChange={(e) => setForm({ ...form, word: e.target.value })}
                    placeholder="vd: библиотека"
                  />
                </label>
                <label className="admin-field">
                  <span>{pick(lang, "Nghĩa tiếng Việt *", "Перевод *")}</span>
                  <input
                    required
                    maxLength={240}
                    value={form.meaning}
                    onChange={(e) =>
                      setForm({ ...form, meaning: e.target.value })
                    }
                    placeholder="vd: thư viện"
                  />
                </label>
              </div>
              <div className="fb-two-cols">
                <label className="admin-field">
                  <span>
                    {pick(lang, "Phiên âm / cách đọc", "Транскрипция")}
                  </span>
                  <input
                    maxLength={120}
                    value={form.phonetic}
                    onChange={(e) =>
                      setForm({ ...form, phonetic: e.target.value })
                    }
                  />
                </label>
                <label className="admin-field">
                  <span>{pick(lang, "Trình độ", "Уровень")}</span>
                  <select
                    value={form.level}
                    onChange={(e) =>
                      setForm({ ...form, level: e.target.value })
                    }
                  >
                    {levels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="admin-field">
                <span>{pick(lang, "Câu ví dụ", "Пример")}</span>
                <input
                  maxLength={320}
                  lang="ru"
                  value={form.example}
                  onChange={(e) =>
                    setForm({ ...form, example: e.target.value })
                  }
                />
              </label>
              <label className="admin-field">
                <span>{pick(lang, "Ghi chú cá nhân", "Заметка")}</span>
                <input
                  maxLength={320}
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                />
              </label>
              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowAdd(false)}
                >
                  {pick(lang, "Hủy", "Отмена")}
                </button>
                <button type="submit" className="primary">
                  {pick(lang, "Lưu vào sổ từ", "Сохранить")}
                </button>
              </div>
            </form>
          )}

          <div className="panel vocab-list-filter">
            <input
              type="search"
              maxLength={120}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pick(
                lang,
                "Tìm từ tiếng Nga, nghĩa, ghi chú…",
                "Поиск слова или перевода…",
              )}
            />
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="">
                {pick(lang, "Mọi trình độ", "Все уровни")}
              </option>
              {levels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {!cards.length ? (
            <section className="panel empty">
              <p>
                {pick(
                  lang,
                  "Chưa có từ nào khớp bộ lọc.",
                  "Нет слов по заданному фильтру.",
                )}
              </p>
            </section>
          ) : (
            <div className="vocab-grid">
              {cards.map((card) => (
                <article className="panel vocab-item-card" key={card.id}>
                  <div className="blog-card-meta">
                    <span className="badge">{card.level}</span>
                    <span className={card.mastered ? "positive" : "tiny"}>
                      {card.mastered
                        ? pick(lang, "Đã nhớ vững", "Выучено")
                        : card.dueNow
                          ? pick(lang, "Cần ôn ngay", "Повторить")
                          : pick(
                              lang,
                              `Lặp ${card.intervalDays} ngày`,
                              `Через ${card.intervalDays} дн.`,
                            )}
                    </span>
                  </div>
                  <div className="blog-vocab-head">
                    <div>
                      <h3 lang="ru">{card.word}</h3>
                      {card.phonetic && (
                        <span className="blog-vocab-phonetic">
                          {card.phonetic}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="blog-speak-chip"
                      onClick={() =>
                        speakRussian(card.word.replace(/\u0301/g, ""))
                      }
                    >
                      🔊
                    </button>
                  </div>
                  <p className="blog-vocab-meaning">{card.meaning}</p>
                  {card.example && (
                    <p className="tiny" lang="ru">
                      {card.example}
                    </p>
                  )}
                  <div className="vocab-item-foot">
                    <span className="tiny">{card.tag || card.source}</span>
                    <button
                      type="button"
                      className="admin-btn-outline is-sm is-danger"
                      onClick={() => handleDelete(card.id)}
                    >
                      {pick(lang, "Xóa", "Удалить")}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
