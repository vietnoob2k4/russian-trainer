"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { listOf, nameIn, titleOf } from "@/lib/client/chat-names";
import { MAX_GROUP_NAME, MAX_NICKNAME } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { ChatAvatar } from "./chat-avatar";
import { ChatDialog } from "./chat-dialog";
import { ChatIcon } from "./chat-icon";

/** A list to choose people (and groups) from, with a search field. */
export function Picker({ people, chosen, onChoose, label }) {
  const { lang } = useTrainer();
  const [query, setQuery] = useState("");
  const shown = listOf(people, { query });
  return (
    <>
      <input
        type="search"
        value={query}
        maxLength={40}
        aria-label={pick(lang, "Tìm theo tên", "Поиск по имени")}
        placeholder={pick(lang, "Tìm theo tên…", "Поиск по имени…")}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="chat-picker" aria-label={label}>
        {shown.map((person) => (
          <li key={person.id}>
            <label>
              <ChatAvatar person={person} />
              <span>
                <strong>{titleOf(person)}</strong>
                <small>
                  {person.kind === "group"
                    ? pick(
                        lang,
                        `Nhóm · ${person.members.length} người`,
                        `Группа · ${person.members.length}`,
                      )
                    : person.roles.map((r) => roleName(r, lang)).join(", ")}
                </small>
              </span>
              <input
                type="checkbox"
                checked={chosen.includes(person.id)}
                onChange={(e) =>
                  onChoose(
                    e.target.checked
                      ? [...chosen, person.id]
                      : chosen.filter((id) => id !== person.id),
                  )
                }
              />
            </label>
          </li>
        ))}
        {!shown.length && (
          <li className="chat-hint">
            {pick(lang, "Không tìm thấy ai.", "Никого не найдено.")}
          </li>
        )}
      </ul>
    </>
  );
}

/** Runs the request of a dialog; it closes on success and stays otherwise. */
function useRequest(onClose) {
  const [busy, setBusy] = useState(false);
  return {
    busy,
    async run(request) {
      if (busy) return;
      setBusy(true);
      const answer = await request();
      setBusy(false);
      if (answer) onClose(answer);
    },
  };
}

/** Creates a group, `withPerson` being chosen already. */
export function ChatGroupDialog({ withPerson, onClose }) {
  const { lang } = useTrainer();
  const { people, change, setSelected } = useChat();
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState(withPerson ? [withPerson.id] : []);
  const { busy, run } = useRequest((answer) => {
    onClose();
    setSelected(answer.id);
  });
  return (
    <ChatDialog
      title={pick(lang, "Tạo nhóm chat", "Новая группа")}
      onClose={onClose}
    >
      <form
        className="chat-fields"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => change("group-create", { name, members: chosen }));
        }}
      >
        <label>
          {pick(lang, "Tên nhóm (không bắt buộc)", "Название (необязательно)")}
          <input
            type="text"
            value={name}
            maxLength={MAX_GROUP_NAME}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <Picker
          people={people.filter((p) => p.kind === "person" && p.canSend)}
          chosen={chosen}
          onChoose={setChosen}
          label={pick(lang, "Thành viên", "Участники")}
        />
        <footer>
          <button
            className="chat-button is-main"
            disabled={!chosen.length || busy}
          >
            {pick(
              lang,
              `Tạo nhóm (${chosen.length + 1} người)`,
              `Создать группу (${chosen.length + 1})`,
            )}
          </button>
        </footer>
      </form>
    </ChatDialog>
  );
}

export function ChatInviteDialog({ group, onClose }) {
  const { lang } = useTrainer();
  const { people, change } = useChat();
  const [chosen, setChosen] = useState([]);
  const { busy, run } = useRequest(onClose);
  const isMember = (id) => group.members.some((member) => member.id === id);
  return (
    <ChatDialog
      title={pick(lang, "Thêm người vào nhóm", "Добавить участников")}
      onClose={onClose}
    >
      <form
        className="chat-fields"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() =>
            change("group-add", { with: group.id, members: chosen }),
          );
        }}
      >
        <Picker
          people={people.filter(
            (p) => p.kind === "person" && p.canSend && !isMember(p.id),
          )}
          chosen={chosen}
          onChoose={setChosen}
          label={pick(lang, "Người có thể thêm", "Можно добавить")}
        />
        <footer>
          <button
            className="chat-button is-main"
            disabled={!chosen.length || busy}
          >
            {pick(
              lang,
              `Thêm ${chosen.length} người`,
              `Добавить (${chosen.length})`,
            )}
          </button>
        </footer>
      </form>
    </ChatDialog>
  );
}

export function ChatForwardDialog({ person, message, onClose }) {
  const { lang, notify } = useTrainer();
  const { people, change } = useChat();
  const [chosen, setChosen] = useState([]);
  const { busy, run } = useRequest(() => {
    onClose();
    notify(pick(lang, "Đã chuyển tiếp.", "Переслано."));
  });
  return (
    <ChatDialog
      title={pick(lang, "Chuyển tiếp tin nhắn", "Переслать сообщение")}
      onClose={onClose}
    >
      <form
        className="chat-fields"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() =>
            change("forward", {
              with: person.id,
              id: message.id,
              to: chosen,
            }),
          );
        }}
      >
        <Picker
          people={people.filter((p) => p.canSend)}
          chosen={chosen}
          onChoose={setChosen}
          label={pick(lang, "Gửi đến", "Кому")}
        />
        <footer>
          <button
            className="chat-button is-main"
            disabled={!chosen.length || busy}
          >
            {pick(lang, "Gửi", "Отправить")}
          </button>
        </footer>
      </form>
    </ChatDialog>
  );
}

export function ChatNameDialog({ group, onClose }) {
  const { lang } = useTrainer();
  const { change } = useChat();
  const [name, setName] = useState(group.name);
  const { busy, run } = useRequest(onClose);
  return (
    <ChatDialog
      title={pick(lang, "Đổi tên nhóm", "Название группы")}
      onClose={onClose}
    >
      <form
        className="chat-fields"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => change("group-name", { with: group.id, name }));
        }}
      >
        <label>
          {pick(
            lang,
            "Để trống nếu muốn dùng tên các thành viên.",
            "Оставьте пустым, чтобы показывать имена участников.",
          )}
          <input
            type="text"
            value={name}
            maxLength={MAX_GROUP_NAME}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <footer>
          <button className="chat-button is-main" disabled={busy}>
            {pick(lang, "Lưu", "Сохранить")}
          </button>
        </footer>
      </form>
    </ChatDialog>
  );
}

function NicknameRow({ person, member }) {
  const { user, lang } = useTrainer();
  const { change } = useChat();
  const saved = person.nicknames?.[member.id] || "";
  const [name, setName] = useState(saved);
  return (
    <li>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void change("nickname", {
            with: person.id,
            member: member.id,
            name: name.trim(),
          });
        }}
      >
        <ChatAvatar person={{ ...member, kind: "person" }} />
        <label>
          {member.username}
          {member.id === user.id && ` (${pick(lang, "bạn", "вы")})`}
          <input
            type="text"
            value={name}
            maxLength={MAX_NICKNAME}
            placeholder={pick(lang, "Đặt biệt danh…", "Прозвище…")}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {name.trim() !== saved && (
          <button
            className="chat-round"
            aria-label={pick(
              lang,
              `Lưu biệt danh của ${member.username}`,
              `Сохранить прозвище: ${member.username}`,
            )}
          >
            <ChatIcon name="done" />
          </button>
        )}
      </form>
    </li>
  );
}

/** Nicknames are for everyone in the conversation, as in the messages. */
export function ChatNicknameDialog({ person, onClose }) {
  const { user, profile, lang } = useTrainer();
  const members =
    person.kind === "group"
      ? person.members
      : [
          person,
          {
            ...user,
            avatar: profile?.avatarUrl,
            avatarFrame: profile?.avatarFrame,
          },
        ];
  return (
    <ChatDialog title={pick(lang, "Biệt danh", "Прозвища")} onClose={onClose}>
      <p className="chat-hint">
        {pick(
          lang,
          "Mọi người trong cuộc trò chuyện đều thấy biệt danh.",
          "Прозвища видят все участники чата.",
        )}
      </p>
      <ul className="chat-nicknames">
        {members.map((member) => (
          <NicknameRow key={member.id} person={person} member={member} />
        ))}
      </ul>
    </ChatDialog>
  );
}

export const confirmClear = (person, lang) =>
  window.confirm(
    pick(
      lang,
      `Xóa toàn bộ tin nhắn với ${titleOf(person)} ở phía bạn? Người khác vẫn giữ tin của họ.`,
      `Удалить у вас всю переписку: ${titleOf(person)}? У других она останется.`,
    ),
  );
export const confirmLeave = (group, lang) =>
  window.confirm(
    pick(
      lang,
      `Rời nhóm “${titleOf(group)}”? Bạn sẽ không xem được tin nhắn của nhóm nữa.`,
      `Покинуть группу «${titleOf(group)}»? Её сообщения станут вам недоступны.`,
    ),
  );
export const confirmRemove = (group, member, lang) =>
  window.confirm(
    pick(
      lang,
      `Xóa ${nameIn(group, member.id)} khỏi nhóm?`,
      `Удалить из группы: ${nameIn(group, member.id)}?`,
    ),
  );
export const confirmBlock = (person, lang) =>
  window.confirm(
    pick(
      lang,
      `Chặn ${titleOf(person)}? Hai người sẽ không nhắn tin hay gọi cho nhau được.`,
      `Заблокировать: ${titleOf(person)}? Вы не сможете писать и звонить друг другу.`,
    ),
  );
