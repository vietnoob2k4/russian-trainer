"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { nameIn } from "@/lib/client/chat-names";
import { MAX_POLL_OPTIONS, MAX_POLL_TEXT } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import { ChatDialog } from "./chat-dialog";
import { ChatIcon } from "./chat-icon";

export function ChatPoll({ person, message, onChange }) {
  const { user, lang } = useTrainer();
  const { change } = useChat();
  const [added, setAdded] = useState("");
  const { question, multiple, options, votes } = message.poll;
  const own = votes[user.id] || [];
  const voters = Object.keys(votes).length;

  async function save(action, body) {
    const answer = await change(action, {
      with: person.id,
      id: message.id,
      ...body,
    });
    if (answer) onChange(answer.message);
    return answer;
  }
  const vote = (id, isChosen) =>
    save("vote", {
      options: isChosen
        ? own.filter((other) => other !== id)
        : multiple
          ? [...own, id]
          : [id],
    });
  return (
    <fieldset className="chat-poll" disabled={!person.canSend}>
      <legend>{question}</legend>
      <small>
        {multiple
          ? pick(lang, "Chọn được nhiều đáp án", "Можно выбрать несколько")
          : pick(lang, "Chọn một đáp án", "Можно выбрать один вариант")}
      </small>
      {options.map(({ id, text }) => {
        const names = Object.keys(votes).filter((by) => votes[by].includes(id));
        const isChosen = own.includes(id);
        return (
          <button
            key={id}
            type="button"
            role={multiple ? "checkbox" : "radio"}
            aria-checked={isChosen}
            style={{ "--share": voters ? names.length / voters : 0 }}
            title={names
              .map((by) =>
                by === user.id ? pick(lang, "Bạn", "Вы") : nameIn(person, by),
              )
              .join(", ")}
            onClick={() => vote(id, isChosen)}
          >
            <i>{isChosen && <ChatIcon name="done" />}</i>
            <span>{text}</span>
            <b>{names.length}</b>
          </button>
        );
      })}
      {person.canSend && options.length < MAX_POLL_OPTIONS && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!added.trim()) return;
            if (await save("poll-option", { text: added })) setAdded("");
          }}
        >
          <input
            type="text"
            value={added}
            maxLength={MAX_POLL_TEXT}
            aria-label={pick(lang, "Thêm lựa chọn", "Добавить вариант")}
            placeholder={pick(lang, "Thêm lựa chọn…", "Добавить вариант…")}
            onChange={(e) => setAdded(e.target.value)}
          />
          {added.trim() && (
            <button
              className="chat-round"
              aria-label={pick(lang, "Thêm", "Добавить")}
            >
              <ChatIcon name="plus" />
            </button>
          )}
        </form>
      )}
      <small>
        {pick(lang, `${voters} người đã chọn`, `Голосов: ${voters}`)}
      </small>
    </fieldset>
  );
}

/** Asks for a question and its options; `action` is the text of its button. */
export function ChatPollDialog({ onSend, onClose, action }) {
  const { lang } = useTrainer();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  const filled = options.map((text) => text.trim()).filter(Boolean);
  const isReady = question.trim() && new Set(filled).size >= 2;

  function write(index, text) {
    const next = options.map((old, i) => (i === index ? text : old));
    // There is always an empty line to go on with.
    if (next.at(-1).trim() && next.length < MAX_POLL_OPTIONS) next.push("");
    setOptions(next);
  }
  return (
    <ChatDialog
      title={pick(lang, "Tạo bình chọn", "Новый опрос")}
      onClose={onClose}
    >
      <form
        className="chat-fields"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isReady) return;
          onSend({ question, multiple, options: [...new Set(filled)] });
          onClose();
        }}
      >
        <label>
          {pick(lang, "Câu hỏi", "Вопрос")}
          <input
            type="text"
            value={question}
            maxLength={MAX_POLL_TEXT}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>{pick(lang, "Các lựa chọn", "Варианты")}</legend>
          {options.map((text, i) => (
            <input
              key={i}
              type="text"
              value={text}
              maxLength={MAX_POLL_TEXT}
              aria-label={pick(lang, `Lựa chọn ${i + 1}`, `Вариант ${i + 1}`)}
              placeholder={pick(lang, `Lựa chọn ${i + 1}`, `Вариант ${i + 1}`)}
              onChange={(e) => write(i, e.target.value)}
            />
          ))}
        </fieldset>
        <label className="is-check">
          <input
            type="checkbox"
            checked={multiple}
            onChange={(e) => setMultiple(e.target.checked)}
          />
          {pick(lang, "Cho chọn nhiều đáp án", "Разрешить несколько ответов")}
        </label>
        <footer>
          <button className="chat-button is-main" disabled={!isReady}>
            {action || pick(lang, "Gửi bình chọn", "Отправить опрос")}
          </button>
        </footer>
      </form>
    </ChatDialog>
  );
}
