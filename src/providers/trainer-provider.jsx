"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  canUseStudyRoutes,
  hasPermissions,
  isStudyPathname,
  landingPathFor,
} from "@/lib/shared/permissions";
import { activityPageOf } from "@/lib/shared/activity";
import { defaultSettings } from "@/lib/client/constants";
import {
  DEFAULT_LANG,
  LANG_STORAGE_KEY,
  normalizeLang,
  pick,
} from "@/lib/shared/i18n";
import { applyRussoTheme } from "@/lib/client/theme";
import { googleResultInUrl, googleResultText } from "@/lib/client/google-login";

const TrainerContext = createContext(null);
export function useTrainer() {
  return useContext(TrainerContext);
}

export function TrainerProvider({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [lang, setLangState] = useState(DEFAULT_LANG);
  const [status, setStatus] = useState(null);
  const [profile, setProfile] = useState(null);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [setupSkipped, setSetupSkipped] = useState(false);
  const [googleResult, setGoogleResult] = useState(googleResultInUrl);
  const [settings, setSettings] = useState(defaultSettings);
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [checks, setChecks] = useState([]);
  const [speechDrafts, setSpeechDrafts] = useState({});
  const [recordingActive, setRecordingActive] = useState(false);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useState("");
  const pending = useRef(false);
  const hydratingPrefs = useRef(false);
  const prefTimer = useRef(null);
  const prefPatch = useRef({});
  const draftTimer = useRef(null);
  const answersRef = useRef(answers);
  const checksRef = useRef(checks);
  const active = !!exam && !result;
  const connected = !!status?.dbConnected;

  useEffect(() => {
    answersRef.current = answers;
    checksRef.current = checks;
  }, [answers, checks]);

  const resetExamState = useCallback(() => {
    setExam(null);
    setAnswers([]);
    setChecks([]);
    setResult(null);
  }, []);

  useEffect(() => {
    function syncLang() {
      try {
        const next = normalizeLang(localStorage.getItem(LANG_STORAGE_KEY));
        setLangState(next);
        document.documentElement.lang = next === "ru" ? "ru" : "vi";
        document.documentElement.dataset.lang = next;
      } catch {
        // Optional preference storage.
      }
    }
    syncLang();
    const onStorage = (event) => {
      if (event.key === LANG_STORAGE_KEY || event.key === null) syncLang();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const syncPreferences = useCallback(
    (patch) => {
      if (!connected || (status?.authRequired && !status?.user)) return;
      if (hydratingPrefs.current) return;
      prefPatch.current = { ...prefPatch.current, ...patch };
      if (prefTimer.current) clearTimeout(prefTimer.current);
      prefTimer.current = setTimeout(() => {
        const body = prefPatch.current;
        prefPatch.current = {};
        fetch("/api/preferences", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }).catch(() => {});
      }, 450);
    },
    [connected, status?.authRequired, status?.user?.id],
  );

  const setLang = useCallback(
    (nextLang, { sync = true } = {}) => {
      const normalized = normalizeLang(nextLang);
      setLangState(normalized);
      document.documentElement.lang = normalized === "ru" ? "ru" : "vi";
      document.documentElement.dataset.lang = normalized;
      try {
        localStorage.setItem(LANG_STORAGE_KEY, normalized);
      } catch {
        /* Optional preference storage. */
      }
      if (sync) syncPreferences({ lang: normalized });
    },
    [syncPreferences],
  );

  useEffect(() => {
    const onThemeChange = (event) => {
      const theme = event?.detail;
      if (
        theme === "default" ||
        theme === "red-gold" ||
        theme === "christmas" ||
        theme === "tet" ||
        theme === "halloween" ||
        theme === "new-year" ||
        theme === "mid-autumn"
      ) {
        syncPreferences({ theme });
      }
    };
    window.addEventListener("russo-theme-change", onThemeChange);
    return () =>
      window.removeEventListener("russo-theme-change", onThemeChange);
  }, [syncPreferences]);

  const reloadStatus = useCallback(
    () =>
      fetch("/api/status", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((next) => next && setStatus(next))
        .catch(() => {}),
    [],
  );

  const api = useCallback(
    async (path, body) => {
      try {
        const response = await fetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(115000),
        });
        const data = await response.json();
        if (!response.ok) {
          if (path === "/api/auth/setup" && response.status === 409)
            setStatus((s) => ({ ...s, accountsConfigured: true }));
          if (data.code === "AUTH_REQUIRED") {
            setStatus((s) => ({ ...s, user: null }));
            resetExamState();
            setHistory([]);
          }
          // The server resolves permissions on every request; ours are stale
          // when it refuses, so reload them to bring the menu up to date.
          if (data.code === "FORBIDDEN") void reloadStatus();
          if (data.code === "DB_REQUIRED") {
            setStatus((s) => ({ ...s, dbConnected: false }));
            setSetupSkipped(false);
          }
          throw new Error(
            data.error ||
              pick(
                normalizeLang(document.documentElement.dataset.lang),
                "Không thể thực hiện. Hãy thử lại.",
                "Не удалось выполнить действие. Попробуйте ещё раз.",
              ),
          );
        }
        return data;
      } catch (error) {
        if (["TimeoutError", "AbortError"].includes(error.name))
          throw new Error(
            pick(
              normalizeLang(document.documentElement.dataset.lang),
              "Yêu cầu mất quá lâu. Hãy thử lại; câu trả lời của bạn vẫn được giữ.",
              "Запрос выполняется слишком долго. Попробуйте ещё раз; ваши ответы сохранены.",
            ),
          );
        throw error;
      }
    },
    [resetExamState, reloadStatus],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/status", { cache: "no-store" })
      .then((r) => {
        if (!r.ok)
          throw new Error("Không kết nối được backend. Hãy khởi động lại app.");
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        setStatus(data);
        if (data.dbConnected) setSettings((s) => ({ ...s, mode: "ai" }));
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const user = status?.user;
  const historyKey = user ? `russo.history.${user.id}` : "russo.history";
  useEffect(() => {
    if (!connected || (status?.authRequired && !user)) return;
    let cancelled = false;
    fetch("/api/preferences", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.preferences) return;
        const prefs = data.preferences;
        hydratingPrefs.current = true;
        try {
          setSettings((s) => ({
            ...s,
            ...(prefs.level ? { level: prefs.level } : {}),
            ...(prefs.profile ? { profile: prefs.profile } : {}),
            ...(prefs.topic ? { topic: prefs.topic } : {}),
            ...(prefs.count ? { count: prefs.count } : {}),
            ...(typeof prefs.hints === "boolean" ? { hints: prefs.hints } : {}),
            ...(prefs.sessionMode ? { sessionMode: prefs.sessionMode } : {}),
            ...(prefs.mode ? { mode: prefs.mode } : {}),
          }));
          if (prefs.lang) setLang(prefs.lang, { sync: false });
          if (prefs.theme) applyRussoTheme(prefs.theme);
        } finally {
          hydratingPrefs.current = false;
        }
      })
      .catch(() => {});

    fetch("/api/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.profile) setProfile(data.profile);
      })
      .catch(() => {});

    if (!user?.isAdmin) {
      fetch("/api/exam/draft", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data?.draft) return;
          const { draft } = data;
          if (!draft.exam || !draft.token || !Array.isArray(draft.answers))
            return;
          setExam((current) =>
            current ? current : { ...draft.exam, token: draft.token },
          );
          setAnswers((current) => (current.length ? current : draft.answers));
          setChecks((current) =>
            current.length
              ? current
              : Array.isArray(draft.checks) &&
                  draft.checks.length === draft.exam.questions.length
                ? draft.checks
                : draft.exam.questions.map(() => null),
          );
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [connected, status?.authRequired, user?.id, setLang]);

  useEffect(() => {
    if (!user) setProfile(null);
  }, [user]);

  const updateProfile = useCallback(
    async (patch) => {
      const data = await api("/api/profile", patch);
      if (data?.profile) setProfile(data.profile);
      return data?.profile;
    },
    [api],
  );

  const uploadAvatar = useCallback(
    async (image) => {
      const data = await api("/api/profile/avatar", { image });
      if (data?.profile) setProfile(data.profile);
      return data?.profile;
    },
    [api],
  );

  const removeAvatar = useCallback(async () => {
    const data = await api("/api/profile/avatar", { action: "remove" });
    if (data?.profile) setProfile(data.profile);
    return data?.profile;
  }, [api]);

  const savedDraftIds = useRef(new Set());
  const saveDraftToDb = useCallback(
    (nextExam, nextAnswers, nextChecks) => {
      if (!connected || !nextExam?.attemptId || !nextExam?.token) return;
      if (status?.authRequired && !status?.user) return;
      if (draftTimer.current) clearTimeout(draftTimer.current);
      draftTimer.current = setTimeout(() => {
        const sendFull = () => {
          const { token, ...publicPart } = nextExam;
          return fetch("/api/exam/draft", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              attemptId: nextExam.attemptId,
              exam: publicPart,
              token,
              answers: nextAnswers,
              checks: nextChecks,
            }),
          }).then((res) => {
            if (res.ok) savedDraftIds.current.add(nextExam.attemptId);
          });
        };
        if (savedDraftIds.current.has(nextExam.attemptId)) {
          fetch("/api/exam/draft", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              attemptId: nextExam.attemptId,
              answers: nextAnswers,
              checks: nextChecks,
            }),
          })
            .then((res) => {
              if (res.status === 404) {
                savedDraftIds.current.delete(nextExam.attemptId);
                return sendFull();
              }
            })
            .catch(() => {});
          return;
        }
        sendFull().catch(() => {});
      }, 600);
    },
    [connected, status?.authRequired, status?.user?.id],
  );

  const deleteDraftFromDb = useCallback(
    (attemptId) => {
      if (!connected || !attemptId) return;
      savedDraftIds.current.delete(attemptId);
      if (draftTimer.current) clearTimeout(draftTimer.current);
      fetch("/api/exam/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", attemptId }),
      }).catch(() => {});
    },
    [connected],
  );
  useEffect(() => {
    if (!status || (status.authRequired && !user)) {
      setHistory([]);
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(historyKey) || "[]");
      if (Array.isArray(saved))
        setHistory(
          saved
            .filter(
              (x) =>
                x &&
                (typeof x.score === "number" || x.score === null) &&
                typeof x.level === "string",
            )
            .slice(0, 50),
        );
    } catch {
      /* Ignore invalid legacy summaries. */
    }
  }, [historyKey, status?.authRequired, user?.id]);

  useEffect(() => {
    if (!active) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    setError("");
  }, [pathname]);
  // Back from Google: say how it went once, and drop it from the address.
  useEffect(() => {
    if (!status || !googleResult) return;
    const text = googleResultText(
      googleResult,
      normalizeLang(document.documentElement.dataset.lang),
    );
    if (status.user) setToast(text);
    else setError(text);
    setGoogleResult(null);
    window.history.replaceState(null, "", window.location.pathname);
  }, [status, googleResult]);

  // For the activity log. A page that only passes by, on the way to where a
  // redirect leads, is gone before the timer is.
  useEffect(() => {
    if (!user?.id || !activityPageOf(pathname)) return undefined;
    const timer = setTimeout(() => {
      fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname }),
      }).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [user?.id, pathname]);

  const isPublicBlog = pathname === "/" || pathname.startsWith("/blog");
  const needsAuth =
    !!status &&
    ((!connected && !setupSkipped) || (status.authRequired && !user));
  useEffect(() => {
    if (!status) return;
    if (needsAuth && !isPublicBlog && pathname !== "/login") {
      router.replace("/login");
    } else if (!needsAuth && pathname === "/login") {
      router.replace(landingPathFor(user));
    } else if (
      user &&
      !isPublicBlog &&
      pathname !== "/login" &&
      ((user.isAdmin &&
        !pathname.startsWith("/admin") &&
        pathname !== "/profile" &&
        pathname !== "/notifications" &&
        pathname !== "/messages") ||
        (!canUseStudyRoutes(user) && isStudyPathname(pathname)))
    ) {
      router.replace(landingPathFor(user));
    }
  }, [status, needsAuth, isPublicBlog, pathname, router, user]);

  function updateSettings(patch) {
    setSettings((s) => ({ ...s, ...patch }));
    syncPreferences(patch);
  }
  function persistHistory(next) {
    setHistory(next);
    try {
      localStorage.setItem(historyKey, JSON.stringify(next));
    } catch {
      setToast(
        pick(
          lang,
          "Trình duyệt không lưu được tóm tắt lịch sử.",
          "Браузеру не удалось сохранить сводку истории.",
        ),
      );
    }
  }
  function navigate(path, { discard = true } = {}) {
    if (pending.current) return;
    if (recordingActive) {
      setToast(
        pick(
          lang,
          "Hãy dừng ghi âm trước khi chuyển trang.",
          "Остановите запись перед переходом на другую страницу.",
        ),
      );
      return;
    }
    if (active && discard) {
      if (
        !window.confirm(
          pick(
            lang,
            "Bạn đang làm bài. Chuyển trang sẽ kết thúc bài chưa nộp. Tiếp tục?",
            "Тест ещё не сдан. Переход завершит текущую попытку. Продолжить?",
          ),
        )
      )
        return;
      deleteDraftFromDb(exam?.attemptId);
      resetExamState();
    }
    setError("");
    router.push(path);
  }
  function clearSpeechDrafts() {
    Object.values(speechDrafts).forEach((d) => {
      if (d.url) URL.revokeObjectURL(d.url);
    });
    setSpeechDrafts({});
  }
  async function run(task) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      return await task();
    } catch (e) {
      setError(e.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function connect() {
    return run(async () => {
      await api("/api/db/connect", {});
      const response = await fetch("/api/status", { cache: "no-store" });
      if (!response.ok)
        throw new Error(
          pick(
            lang,
            "Không kiểm tra được tài khoản. Hãy thử lại.",
            "Не удалось проверить аккаунт. Попробуйте ещё раз.",
          ),
        );
      const nextStatus = await response.json();
      setStatus(nextStatus);
      setSetupSkipped(false);
      updateSettings({ mode: "ai" });
      router.push(
        nextStatus.authRequired && !nextStatus.user
          ? "/login"
          : landingPathFor(nextStatus.user),
      );
    });
  }
  async function databaseSettings() {
    if (connected) return;
    await connect();
  }
  async function authenticate(body, setup = false) {
    return run(async () => {
      const data = await api(
        setup ? "/api/auth/setup" : "/api/auth/login",
        body,
      );
      setStatus((s) => ({ ...s, user: data.user, accountsConfigured: true }));
      setHistory([]);
      router.push(landingPathFor(data.user));
    });
  }
  async function logout() {
    if (recordingActive) {
      setToast(
        pick(
          lang,
          "Hãy dừng ghi âm trước khi đăng xuất.",
          "Остановите запись перед выходом.",
        ),
      );
      return;
    }
    if (
      active &&
      !window.confirm(
        pick(
          lang,
          "Bài đang làm chưa được nộp. Bạn vẫn muốn đăng xuất?",
          "Тест ещё не отправлен. Всё равно выйти?",
        ),
      )
    )
      return;
    return run(async () => {
      await api("/api/auth/logout", {});
      try {
        for (const key of Object.keys(localStorage)) {
          if (key === "russo.history" || key.startsWith("russo.history.")) {
            localStorage.removeItem(key);
          }
        }
      } catch {
        /* Ignore storage errors. */
      }
      setStatus((s) => ({ ...s, user: null }));
      resetExamState();
      setHistory([]);
      clearSpeechDrafts();
      router.push("/login");
    });
  }
  async function start({
    fresh = false,
    examId,
    random = false,
    mistakes = false,
    count,
    level,
    skill = "",
    sessionMode,
  } = {}) {
    if (!fresh && !examId && !random && !mistakes && settings.mode === "ai") {
      navigate("/library");
      return;
    }
    if (
      (settings.mode === "ai" || random || examId || mistakes) &&
      !connected
    ) {
      setSetupSkipped(false);
      return;
    }
    return run(async () => {
      const nextMode = mistakes
        ? "mistakes"
        : random || examId
          ? "ai"
          : settings.mode;
      const nextSessionMode =
        sessionMode || (mistakes ? "practice" : settings.sessionMode);
      const next = await api("/api/exam", {
        ...settings,
        lang,
        mode: nextMode,
        sessionMode: nextSessionMode,
        ...(count !== undefined ? { count } : {}),
        ...(level !== undefined ? { level } : {}),
        ...(mistakes ? { skill } : {}),
        fresh,
        random,
        hints: nextSessionMode === "practice" && settings.hints,
        ...(examId ? { examId } : {}),
      });
      clearSpeechDrafts();
      const initialAnswers = next.questions.map(() => "");
      const initialChecks = next.questions.map(() => null);
      setExam(next);
      setAnswers(initialAnswers);
      setChecks(initialChecks);
      setResult(null);
      saveDraftToDb(next, initialAnswers, initialChecks);
      router.push("/exam");
    });
  }
  function changeAnswer(index, value) {
    const nextAnswers = answers.map((answer, i) =>
      i === index ? value : answer,
    );
    const nextChecks = checks.map((check, i) => (i === index ? null : check));
    setAnswers(nextAnswers);
    setChecks(nextChecks);
    setError("");
    saveDraftToDb(exam, nextAnswers, nextChecks);
  }
  async function checkAnswer(index, answer = answers[index], useAI = false) {
    if (exam.sessionMode === "exam") return;
    if (!answer.trim()) {
      setToast(
        pick(
          lang,
          "Hãy nhập câu trả lời trước khi kiểm tra.",
          "Введите ответ перед проверкой.",
        ),
      );
      return;
    }
    return run(async () => {
      const checked = await api("/api/check", {
        token: exam.token,
        questionId: index,
        answer,
        useAI,
        lang,
      });
      // The answer may have been set in the same event that started this
      // check (choice questions), so read the latest answers, not the closure.
      const nextChecks = checksRef.current.map((value, i) =>
        i === index ? checked : value,
      );
      checksRef.current = nextChecks;
      setChecks(nextChecks);
      saveDraftToDb(exam, answersRef.current, nextChecks);
    });
  }
  async function submit(useAI = false, { force = false } = {}) {
    const currentAnswers = answersRef.current;
    const missing = currentAnswers.filter((a) => !a.trim()).length;
    if (missing && exam.sessionMode === "exam" && !force) {
      setToast(
        pick(
          lang,
          `Còn ${missing} câu chưa trả lời.`,
          `Осталось вопросов без ответа: ${missing}.`,
        ),
      );
      return;
    }
    if (
      missing &&
      !force &&
      !window.confirm(
        pick(
          lang,
          `Bạn còn ${missing} câu chưa trả lời. Vẫn nộp bài?`,
          `Осталось ${missing} вопросов без ответа. Всё равно сдать тест?`,
        ),
      )
    )
      return;
    return run(async () => {
      if (draftTimer.current) clearTimeout(draftTimer.current);
      const graded = await api("/api/grade", {
        token: exam.token,
        answers: currentAnswers,
        useAI,
        lang,
      });
      setResult(graded);
      const now = new Date();
      const entry = {
        id: graded.attemptId,
        cloud: !!graded.historySaved,
        level: exam.level,
        title: exam.title,
        mode: exam.mode,
        source: exam.source,
        sessionMode: exam.sessionMode,
        hints: exam.hints,
        score: graded.score,
        pendingReview: graded.pendingReview || 0,
        count: exam.questions.length,
        seconds: Math.round((now.getTime() - exam.startedAt) / 1000),
        day: new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Ho_Chi_Minh",
        }).format(now),
        date: now.toISOString(),
      };
      persistHistory(
        [entry, ...history.filter((h) => !entry.id || h.id !== entry.id)].slice(
          0,
          50,
        ),
      );
      router.push("/result");
    });
  }
  function skipDatabase() {
    setSetupSkipped(true);
    updateSettings({ mode: "sample" });
  }
  const can = useCallback((...codes) => hasPermissions(user, codes), [user]);
  const updateSpeechDraft = useCallback(
    (index, draft) =>
      setSpeechDrafts((old) => ({
        ...old,
        [index]: { ...old[index], ...draft },
      })),
    [],
  );
  const value = useMemo(
    () => ({
      lang,
      setLang,
      isRu: lang === "ru",
      status,
      user,
      profile,
      reloadStatus,
      updateProfile,
      uploadAvatar,
      removeAvatar,
      securityOpen,
      setSecurityOpen,
      can,
      authenticate,
      logout,
      speechDrafts,
      updateSpeechDraft,
      recordingActive,
      setRecordingActive,
      setupSkipped,
      connected,
      settings,
      updateSettings,
      exam,
      answers,
      checks,
      result,
      busy,
      error,
      setError,
      notify: setToast,
      history,
      persistHistory,
      api,
      navigate,
      connect,
      databaseSettings,
      start,
      changeAnswer,
      checkAnswer,
      submit,
      skipDatabase,
      run,
    }),
    [
      lang,
      setLang,
      status,
      user,
      profile,
      reloadStatus,
      updateProfile,
      uploadAvatar,
      removeAvatar,
      securityOpen,
      can,
      authenticate,
      logout,
      speechDrafts,
      updateSpeechDraft,
      recordingActive,
      setupSkipped,
      connected,
      settings,
      updateSettings,
      exam,
      answers,
      checks,
      result,
      busy,
      error,
      history,
      persistHistory,
      api,
      navigate,
      connect,
      databaseSettings,
      start,
      changeAnswer,
      checkAnswer,
      submit,
      skipDatabase,
      run,
    ],
  );
  return (
    <TrainerContext.Provider value={value}>
      {children}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </TrainerContext.Provider>
  );
}
