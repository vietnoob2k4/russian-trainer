"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { defaultSettings } from "@/lib/client/constants";

const TrainerContext = createContext(null);
export function useTrainer() {
  return useContext(TrainerContext);
}

export function TrainerProvider({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [status, setStatus] = useState(null);
  const [setupSkipped, setSetupSkipped] = useState(false);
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
  const active = !!exam && !result;
  const connected = !!status?.dbConnected;

  const api = useCallback(async (path, body) => {
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(115000),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.code === "DB_REQUIRED") {
          setStatus((s) => ({ ...s, dbConnected: false }));
          setSetupSkipped(false);
        }
        throw new Error(data.error || "Không thể thực hiện. Hãy thử lại.");
      }
      return data;
    } catch (error) {
      if (["TimeoutError", "AbortError"].includes(error.name))
        throw new Error(
          "Yêu cầu mất quá lâu. Hãy thử lại; câu trả lời của bạn vẫn được giữ.",
        );
      throw error;
    }
  }, []);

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
    try {
      const saved = JSON.parse(localStorage.getItem("russo.history") || "[]");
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
    return () => {
      cancelled = true;
    };
  }, []);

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

  function updateSettings(patch) {
    setSettings((s) => ({ ...s, ...patch }));
  }
  function persistHistory(next) {
    setHistory(next);
    try {
      localStorage.setItem("russo.history", JSON.stringify(next));
    } catch {
      setToast("Trình duyệt không lưu được tóm tắt lịch sử.");
    }
  }
  function navigate(path, { discard = true } = {}) {
    if (pending.current) return;
    if (recordingActive) {
      setToast("Hãy dừng ghi âm trước khi chuyển trang.");
      return;
    }
    if (active && discard) {
      if (
        !window.confirm(
          "Bạn đang làm bài. Chuyển trang sẽ kết thúc bài chưa nộp. Tiếp tục?",
        )
      )
        return;
      setExam(null);
      setAnswers([]);
      setChecks([]);
      setResult(null);
    }
    setError("");
    router.push(path);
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
  async function connect(username, password) {
    return run(async () => {
      await api("/api/db/connect", { username, password });
      setStatus((s) => ({ ...s, dbConnected: true }));
      setSetupSkipped(false);
      updateSettings({ mode: "ai" });
      router.push("/");
    });
  }
  async function databaseSettings() {
    if (
      active &&
      !window.confirm("Ngắt kết nối sẽ kết thúc bài đang làm. Tiếp tục?")
    )
      return;
    return run(async () => {
      if (connected) await api("/api/db/disconnect", {});
      setStatus((s) => ({ ...s, dbConnected: false }));
      setSetupSkipped(false);
      setExam(null);
      setResult(null);
      router.push("/");
    });
  }
  async function start({ fresh = false, examId, random = false } = {}) {
    if (!fresh && !examId && !random && settings.mode === "ai") {
      navigate("/library");
      return;
    }
    if ((settings.mode === "ai" || random || examId) && !connected) {
      setSetupSkipped(false);
      return;
    }
    return run(async () => {
      const next = await api("/api/exam", {
        ...settings,
        mode: random || examId ? "ai" : settings.mode,
        fresh,
        random,
        hints: settings.sessionMode === "practice" && settings.hints,
        ...(examId ? { examId } : {}),
      });
      Object.values(speechDrafts).forEach((d) => {
        if (d.url) URL.revokeObjectURL(d.url);
      });
      setSpeechDrafts({});
      setExam(next);
      setAnswers(next.questions.map(() => ""));
      setChecks(next.questions.map(() => null));
      setResult(null);
      router.push("/exam");
    });
  }
  function changeAnswer(index, value) {
    setAnswers((old) => old.map((answer, i) => (i === index ? value : answer)));
    setChecks((old) => old.map((check, i) => (i === index ? null : check)));
    setError("");
  }
  async function checkAnswer(index, answer = answers[index], useAI = false) {
    if (exam.sessionMode === "exam") return;
    if (!answer.trim()) {
      setToast("Hãy nhập câu trả lời trước khi kiểm tra.");
      return;
    }
    return run(async () => {
      const checked = await api("/api/check", {
        token: exam.token,
        questionId: index,
        answer,
        useAI,
      });
      setChecks((old) =>
        old.map((value, i) => (i === index ? checked : value)),
      );
    });
  }
  async function submit(useAI = false) {
    const missing = answers.filter((a) => !a.trim()).length;
    if (missing && exam.sessionMode === "exam") {
      setToast(`Còn ${missing} câu chưa trả lời.`);
      return;
    }
    if (
      missing &&
      !window.confirm(`Bạn còn ${missing} câu chưa trả lời. Vẫn nộp bài?`)
    )
      return;
    return run(async () => {
      const graded = await api("/api/grade", { token: exam.token, answers });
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
  const value = {
    status,
    speechDrafts,
    updateSpeechDraft: (index, draft) =>
      setSpeechDrafts((old) => ({
        ...old,
        [index]: { ...old[index], ...draft },
      })),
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
  };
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
