"use client";

import "@/styles/assistant.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChatIcon } from "@/components/chat/chat-icon";
import { pick } from "@/lib/shared/i18n";
import { useChat } from "@/providers/chat-provider";
import { useTrainer } from "@/providers/trainer-provider";
import {
  AnalyzerAnswer,
  HelperAnswer,
  RoleplayAnswer,
  TranslationAnswer,
} from "./assistant-answers";

const MAX_TEXT = 400;
const MAX_TRANSLATION = 1000;
const MODES = [
  ["ask", "Hỏi đáp", "Вопросы", false],
  ["translate", "Dịch", "Перевод", true],
  ["analyze", "Phân tích", "Разбор", false],
  ["roleplay", "Nhập vai", "Диалог", false],
];
const ROLEPLAY_SCENARIOS = [
  ["cafe", "Quán cà phê", "Кафе"],
  ["shop", "Cửa hàng", "Магазин"],
  ["directions", "Hỏi đường", "Дорога"],
  ["clinic", "Phòng khám", "Клиника"],
];
const TRANSLATION_SAMPLES = [
  "Сколько это стоит?",
  "Bạn có thể nói chậm hơn được không?",
];
// Long enough to see the doll think; answers themselves take milliseconds.
const THINKING_MS = 650;
const HELLO_AFTER_MS = 2500;
const HELLO_FOR_MS = 9000;
const HELLO_KEY = "russo-assistant-hello";
const SPOT_KEY = "russo-assistant-spot";
// A press that moves less than this is still a click.
const DRAG_AFTER_PX = 6;
const SHAKE_WINDOW_MS = 750;
const SHAKE_REVERSALS = 2;
const SHAKE_STEP_PX = 12;
const SHAKE_REACTION_MS = 2600;
const DROP_REACTION_MS = 750;
const SHAKE_REACTIONS = [
  ["Ой-ой! Chóng mặt quá!", "Ой-ой! Кружится голова!"],
  ["Hihi, mình là lật đật Nga mà!", "Хи-хи, я ведь неваляшка!"],
  ["Ух! Nhẹ tay chút thôi nhé!", "Ух! Полегче, пожалуйста!"],
];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const share = (value) => Math.min(1, Math.max(0, value));
const clampTilt = (value) => Math.min(24, Math.max(-24, value));

/**
 * Lets her be dragged anywhere on the screen. `spot` is null in her usual
 * corner, otherwise her share (0–1) of the free width and height, so that she
 * stays on screen in a window of any size. Rapid back-and-forth dragging wakes
 * a matryoshka wobble + dizzy star reaction.
 */
function useDraggableSpot() {
  const [spot, setSpot] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [reaction, setReaction] = useState(null); // null | { kind: "dropped" | "shaken", line: number }
  const press = useRef(null);
  const wasDragged = useRef(false);
  const shakeCalmTimer = useRef(null);
  const tiltResetTimer = useRef(null);
  const reactionTimer = useRef(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SPOT_KEY));
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y))
        setSpot({ x: share(saved.x), y: share(saved.y) });
    } catch {
      /* Ignore storage errors. */
    }
    return () => {
      clearTimeout(shakeCalmTimer.current);
      clearTimeout(tiltResetTimer.current);
      clearTimeout(reactionTimer.current);
    };
  }, []);

  function onPointerDown(e) {
    if (e.button !== 0 || !e.isPrimary) return;
    // From the start: a quick flick leaves her before the first move event.
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    const now = performance.now();
    wasDragged.current = false;
    clearTimeout(reactionTimer.current);
    clearTimeout(shakeCalmTimer.current);
    clearTimeout(tiltResetTimer.current);
    setReaction(null);
    setShaking(false);
    e.currentTarget.style.setProperty("--masha-tilt", "0deg");
    press.current = {
      id: e.pointerId,
      target: e.currentTarget,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: now,
      anchorX: e.clientX,
      anchorY: e.clientY,
      dirX: 0,
      dirY: 0,
      reversals: [],
      shakenEver: false,
      dx: e.clientX - box.left,
      dy: e.clientY - box.top,
      moved: null,
    };
  }
  function onPointerMove(e) {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    if (!p.moved) {
      if (
        Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < DRAG_AFTER_PX
      )
        return;
      setDragging(true);
    }
    const now = performance.now();
    const dt = Math.max(8, now - p.lastTime);
    const vx = (e.clientX - p.lastX) / dt;
    const tilt = clampTilt(-vx * 14);
    e.currentTarget.style.setProperty("--masha-tilt", `${tilt.toFixed(1)}deg`);

    clearTimeout(tiltResetTimer.current);
    tiltResetTimer.current = setTimeout(() => {
      p.target?.style.setProperty("--masha-tilt", "0deg");
    }, 90);

    // Track rapid horizontal or vertical reversals while holding her.
    let flipped = false;
    const spanX = e.clientX - p.anchorX;
    if (Math.abs(spanX) >= SHAKE_STEP_PX) {
      const dir = Math.sign(spanX);
      if (p.dirX && dir !== p.dirX) flipped = true;
      p.dirX = dir;
      p.anchorX = e.clientX;
    }
    const spanY = e.clientY - p.anchorY;
    if (Math.abs(spanY) >= SHAKE_STEP_PX) {
      const dir = Math.sign(spanY);
      if (p.dirY && dir !== p.dirY) flipped = true;
      p.dirY = dir;
      p.anchorY = e.clientY;
    }
    if (flipped) {
      p.reversals = p.reversals
        .filter((ts) => now - ts <= SHAKE_WINDOW_MS)
        .concat(now);
      if (p.reversals.length >= SHAKE_REVERSALS) {
        p.shakenEver = true;
        setShaking(true);
        clearTimeout(shakeCalmTimer.current);
        shakeCalmTimer.current = setTimeout(() => setShaking(false), 420);
      }
    }

    p.lastX = e.clientX;
    p.lastY = e.clientY;
    p.lastTime = now;

    const { offsetWidth, offsetHeight } = e.currentTarget;
    const { clientWidth, clientHeight } = document.documentElement;
    p.moved = {
      x: share((e.clientX - p.dx) / Math.max(1, clientWidth - offsetWidth)),
      y: share((e.clientY - p.dy) / Math.max(1, clientHeight - offsetHeight)),
    };
    setSpot(p.moved);
  }
  function onPointerEnd(e) {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    press.current = null;
    clearTimeout(tiltResetTimer.current);
    clearTimeout(shakeCalmTimer.current);
    e.currentTarget.style.setProperty("--masha-tilt", "0deg");
    setShaking(false);
    if (!p.moved) return;
    setDragging(false);
    // The browser reports a click right after the drop.
    wasDragged.current = true;
    setTimeout(() => (wasDragged.current = false));
    if (p.shakenEver) {
      const line = Math.floor(Math.random() * SHAKE_REACTIONS.length);
      setReaction({ kind: "shaken", line });
      reactionTimer.current = setTimeout(
        () => setReaction(null),
        SHAKE_REACTION_MS,
      );
    } else {
      setReaction({ kind: "dropped", line: 0 });
      reactionTimer.current = setTimeout(
        () => setReaction(null),
        DROP_REACTION_MS,
      );
    }
    try {
      localStorage.setItem(SPOT_KEY, JSON.stringify(p.moved));
    } catch {
      /* Ignore storage errors. */
    }
  }
  return {
    spot,
    dragging,
    shaking,
    reaction,
    clearReaction: () => setReaction(null),
    wasDragged,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
    },
  };
}

function Conversation({ mode, setMode, mood, setMood, talk, onClose }) {
  const { api, lang, status, user } = useTrainer();
  const { setPanel } = useChat();
  const [messages, setMessages] = talk;
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [scenario, setScenario] = useState("cafe");
  const input = useRef(null);
  const log = useRef(null);
  const talking = useRef(null);
  const mounted = useRef(true);
  const busy = mood === "think";
  const translating = mode === "translate";
  const analyzing = mode === "analyze";
  const roleplaying = mode === "roleplay";
  // Translations are paid for, so they are for people with an account.
  const locked = translating && status?.authRequired && !user;

  const ask = useCallback(
    async (question, scenarioOverride) => {
      setError("");
      const activeScenario = scenarioOverride || scenario;
      if (question)
        setMessages((old) => [...old, { id: old.length, own: true, question }]);
      setMood("think");
      clearTimeout(talking.current);
      try {
        const history = roleplaying
          ? messages.slice(-6).map((m) => ({
              role: m.own ? "user" : "assistant",
              text: m.own ? m.question : m.answer?.reply || "",
            }))
          : undefined;
        const [answer] = await Promise.all([
          api("/api/assistant", {
            text: question,
            lang,
            mode,
            ...(roleplaying ? { scenario: activeScenario, history } : {}),
          }),
          wait(question ? THINKING_MS : 0),
        ]);
        setMessages((old) => [...old, { id: old.length, answer }]);
        setMood("talk");
        const spokenLen = (
          answer.text ||
          answer.translation ||
          answer.reply ||
          answer.summary ||
          ""
        ).length;
        talking.current = setTimeout(
          () => setMood("idle"),
          Math.min(1200 + spokenLen * 12, 4500),
        );
      } catch (e) {
        setMood("idle");
        if (!mounted.current) return;
        setError(e.message);
        if (!question) return;
        // Back into the field, to be sent again.
        setMessages((old) => (old.at(-1)?.own ? old.slice(0, -1) : old));
        setText((typed) => typed || question);
      }
    },
    [api, lang, mode, messages, roleplaying, scenario, setMessages, setMood],
  );

  // In the helper's and roleplay modes she speaks first.
  const started = useRef(translating || analyzing || messages.length > 0);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    ask("");
  }, [ask]);
  useEffect(() => {
    mounted.current = true;
    // On a phone this would raise the keyboard over the suggestions.
    if (window.matchMedia("(pointer: fine)").matches) input.current?.focus();
    return () => {
      mounted.current = false;
    };
  }, []);
  // A new answer starts at its question, so that it is read from the top.
  useEffect(() => {
    const element = log.current;
    const last = element.querySelector(".assistant-turn:last-of-type");
    const from = last?.previousElementSibling?.classList.contains("own")
      ? last.previousElementSibling
      : last;
    if (from) element.scrollTop = from.offsetTop - 12;
  }, [messages]);

  function submit(e) {
    e.preventDefault();
    const question = text.trim();
    if (!question || busy) return;
    setText("");
    ask(question);
  }
  // The panel covers the whole page on a phone.
  const leave = () =>
    window.matchMedia("(max-width: 700px)").matches && setPanel(null);
  const suggestions = translating
    ? messages.length || locked
      ? []
      : TRANSLATION_SAMPLES
    : messages.at(-1)?.answer?.suggestions || [];
  const field = {
    ref: input,
    value: text,
    enterKeyHint: "send",
    onChange: (e) => setText(e.target.value),
  };
  return (
    <>
      <div className="chat-heading">
        <span className={`doll doll-${mood}`} aria-hidden="true" />
        <div className="chat-heading-text">
          <h2>{pick(lang, "Masha · trợ lý AI", "Маша · ИИ-помощница")}</h2>
          <p>
            {translating
              ? busy
                ? pick(lang, "Đang dịch…", "Перевожу…")
                : pick(lang, "Dịch Nga ⇄ Việt", "Русский ⇄ вьетнамский")
              : busy
                ? pick(lang, "Đang nghĩ…", "Думаю…")
                : pick(lang, "Tư vấn học tiếng Nga", "Советы по русскому")}
          </p>
        </div>
        <div className="chat-actions">
          <button
            type="button"
            aria-label={pick(lang, "Xóa cuộc trò chuyện", "Очистить диалог")}
            title={pick(lang, "Bắt đầu lại", "Начать заново")}
            disabled={busy}
            onClick={() => {
              setMessages([]);
              setError("");
              if (!translating) ask("");
            }}
          >
            <ChatIcon name="clear" />
          </button>
          <button
            type="button"
            aria-label={pick(lang, "Đóng trợ lý", "Закрыть помощницу")}
            title={pick(lang, "Đóng", "Закрыть")}
            onClick={onClose}
          >
            <ChatIcon name="close" />
          </button>
        </div>
      </div>
      <div
        className="assistant-modes"
        role="group"
        aria-label={pick(lang, "Chế độ của Masha", "Режим Маши")}
      >
        {MODES.filter(([, , , needsAi]) => !needsAi || status?.ai).map(
          ([key, vi, ru]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              disabled={busy}
              onClick={() => setMode(key)}
            >
              {pick(lang, vi, ru)}
            </button>
          ),
        )}
      </div>
      {roleplaying && (
        <div
          className="assistant-modes is-sub"
          role="group"
          aria-label={pick(lang, "Tình huống nhập vai", "Ситуация")}
        >
          {ROLEPLAY_SCENARIOS.map(([id, vi, ru]) => (
            <button
              key={id}
              type="button"
              aria-pressed={scenario === id}
              disabled={busy}
              onClick={() => {
                setScenario(id);
                setMessages([]);
                void ask("", id);
              }}
            >
              {pick(lang, vi, ru)}
            </button>
          ))}
        </div>
      )}
      <div
        className="chat-log"
        ref={log}
        role="log"
        tabIndex={0}
        aria-label={pick(lang, "Trò chuyện với Masha", "Диалог с Машей")}
      >
        {translating && (
          <article className="chat-message">
            <p>
              {locked
                ? pick(
                    lang,
                    "Bạn đăng nhập để mình dịch giúp nhé.",
                    "Войдите в аккаунт, и я помогу с переводом.",
                  )
                : pick(
                    lang,
                    "Gửi mình câu tiếng Nga hoặc tiếng Việt. Mình tự nhận ra rồi dịch sang tiếng kia.",
                    "Пришлите текст на русском или вьетнамском: я сама определю язык и переведу на другой.",
                  )}
            </p>
            {locked && (
              <ul className="assistant-links">
                <li>
                  <Link href="/login" onClick={leave}>
                    {pick(lang, "Đăng nhập", "Войти")}
                  </Link>
                </li>
              </ul>
            )}
          </article>
        )}
        {analyzing && !messages.length && (
          <article className="chat-message">
            <p>
              {pick(
                lang,
                "Dán một câu tiếng Nga để mình tách từ, chỉ ra giới từ, cách và đuôi động từ nhé.",
                "Пришлите русское предложение — я разберу слова и грамматику.",
              )}
            </p>
          </article>
        )}
        {messages.map((m) => (
          <article
            key={m.id}
            className={`assistant-turn chat-message${m.own ? " own" : ""}`}
          >
            {m.own ? (
              <p>{m.question}</p>
            ) : translating ? (
              <TranslationAnswer answer={m.answer} lang={lang} />
            ) : analyzing ? (
              <AnalyzerAnswer answer={m.answer} lang={lang} />
            ) : roleplaying ? (
              <RoleplayAnswer
                answer={m.answer}
                lang={lang}
                onHint={(hint) => ask(hint)}
              />
            ) : (
              <HelperAnswer answer={m.answer} lang={lang} onLeave={leave} />
            )}
          </article>
        ))}
        {busy && (
          <p className="assistant-typing" aria-hidden="true">
            <i />
            <i />
            <i />
          </p>
        )}
        {!busy && suggestions.length > 0 && (
          <div
            className="assistant-suggestions"
            role="group"
            aria-label={pick(lang, "Câu hỏi gợi ý", "Подсказки")}
          >
            {suggestions.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => ask(question)}
              >
                {question}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {!locked && (
        <form className="chat-form" onSubmit={submit}>
          {translating ? (
            <textarea
              {...field}
              rows={2}
              maxLength={MAX_TRANSLATION}
              aria-label={pick(lang, "Câu cần dịch", "Текст для перевода")}
              placeholder={pick(
                lang,
                "Nhập tiếng Nga hoặc tiếng Việt…",
                "Текст на русском или вьетнамском…",
              )}
              onKeyDown={(e) => {
                // Enter also confirms a word in Vietnamese input methods.
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                )
                  submit(e);
              }}
            />
          ) : (
            <input
              {...field}
              maxLength={MAX_TEXT}
              autoComplete="off"
              aria-label={pick(lang, "Câu hỏi cho Masha", "Вопрос Маше")}
              placeholder={pick(
                lang,
                "Ví dụ: cách 4 dùng khi nào?",
                "Например: что такое СВ?",
              )}
            />
          )}
          <button
            className="chat-send"
            aria-label={
              translating
                ? pick(lang, "Dịch", "Перевести")
                : pick(lang, "Gửi", "Отправить")
            }
            disabled={busy || !text.trim()}
          >
            <ChatIcon name="send" />
          </button>
          <small className="assistant-note">
            {translating
              ? pick(
                  lang,
                  "Dịch bằng AI của OpenAI, có thể chưa chính xác.",
                  "Перевод делает ИИ OpenAI; возможны ошибки.",
                )
              : pick(
                  lang,
                  "Trả lời tự động từ nội dung trên trang, có thể chưa chính xác.",
                  "Ответы автоматические, по материалам сайта; возможны ошибки.",
                )}
          </small>
        </form>
      )}
    </>
  );
}

function Assistant() {
  const { lang } = useTrainer();
  const { panel, setPanel } = useChat();
  const [mood, setMood] = useState("idle");
  const [mode, setMode] = useState("ask");
  // Each mode keeps a conversation of its own.
  const talks = {
    ask: useState([]),
    translate: useState([]),
    analyze: useState([]),
    roleplay: useState([]),
  };
  const [hello, setHello] = useState(false);
  const launcher = useRef(null);
  const open = panel === "assistant";
  const {
    spot,
    dragging,
    shaking,
    reaction,
    clearReaction,
    wasDragged,
    handlers,
  } = useDraggableSpot();
  const spotStyle = spot
    ? { "--spot-x": spot.x, "--spot-y": spot.y }
    : undefined;
  const spotClass = spot
    ? ` is-moved${spot.x > 0.5 ? " on-right" : ""}${spot.y < 0.2 ? " on-top" : ""}`
    : "";
  const isShaken = reaction?.kind === "shaken";
  const isDropped = reaction?.kind === "dropped";
  const showStars = (dragging && shaking) || isShaken;

  // She introduces herself once per visit.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(HELLO_KEY)) return;
    } catch {
      return;
    }
    const show = setTimeout(() => {
      sessionStorage.setItem(HELLO_KEY, "1");
      setHello(true);
    }, HELLO_AFTER_MS);
    const hide = setTimeout(
      () => setHello(false),
      HELLO_AFTER_MS + HELLO_FOR_MS,
    );
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  function toggle() {
    if (wasDragged.current) return;
    setHello(false);
    clearReaction();
    setPanel(open ? null : "assistant");
  }
  return (
    <>
      {open && (
        <section
          id="assistant-widget"
          className={`chat-widget assistant-widget${spotClass}`}
          style={spotStyle}
          aria-label={pick(lang, "Trợ lý Masha", "Помощница Маша")}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            setPanel(null);
            launcher.current?.focus();
          }}
        >
          <Conversation
            key={mode}
            mode={mode}
            setMode={setMode}
            mood={mood}
            setMood={setMood}
            talk={talks[mode]}
            onClose={() => {
              setPanel(null);
              launcher.current?.focus();
            }}
          />
        </section>
      )}
      <div className={`assistant-spot${spotClass}`} style={spotStyle}>
        {isShaken && !open && (
          <button
            type="button"
            className="assistant-hello assistant-shake-note"
            onClick={toggle}
          >
            {pick(lang, ...SHAKE_REACTIONS[reaction.line])}
          </button>
        )}
        {hello && !open && !isShaken && (
          <button type="button" className="assistant-hello" onClick={toggle}>
            {pick(
              lang,
              "Привет! Cần tư vấn học tiếng Nga không?",
              "Привет! Помочь с русским?",
            )}
          </button>
        )}
        <button
          ref={launcher}
          type="button"
          className={`assistant-launcher${dragging ? " is-dragging" : ""}${shaking ? " is-shaking" : ""}${isShaken ? " is-shaken" : ""}${isDropped ? " is-dropped" : ""}`}
          aria-label={
            open
              ? pick(lang, "Đóng trợ lý Masha", "Закрыть помощницу")
              : pick(lang, "Hỏi trợ lý Masha", "Спросить Машу")
          }
          title={pick(
            lang,
            "Trợ lý AI Masha · kéo hoặc lắc để đùa cùng Masha",
            "ИИ-помощница Маша · перетащите или встряхните",
          )}
          aria-expanded={open}
          aria-controls="assistant-widget"
          onClick={toggle}
          {...handlers}
        >
          {showStars && (
            <span
              className={`assistant-shake-stars${!shaking && isShaken ? " is-fading" : ""}`}
              aria-hidden="true"
            >
              <span className="shake-star s1">✦</span>
              <span className="shake-star s2">★</span>
              <span className="shake-star s3">✧</span>
            </span>
          )}
          <span
            className={`doll doll-${hello && !open ? "talk" : mood}`}
            aria-hidden="true"
          />
        </button>
      </div>
    </>
  );
}

/** The matryoshka who answers questions, on every page but login and exams. */
export function AssistantWidget() {
  const pathname = usePathname();
  const { status, user } = useTrainer();
  const isBlog = pathname === "/" || pathname.startsWith("/blog");
  const inside = status && (user || !status.authRequired);
  if (pathname === "/login" || pathname === "/exam" || !(isBlog || inside))
    return null;
  // Another account starts a conversation of its own.
  return <Assistant key={user?.id || "guest"} />;
}
