"use client";

import "@/styles/call.css";
import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useCall } from "@/providers/call-provider";
import { canShareScreen } from "@/lib/client/call-devices";
import { nameIn, titleOf } from "@/lib/client/chat-names";
import { durationText } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import { ChatAvatar } from "./chat-avatar";
import { ChatIcon } from "./chat-icon";

/** Plays a stream; `kind` is "audio" or "video". */
function Playback({ kind: Tag, stream, ...props }) {
  const element = useRef(null);
  useEffect(() => {
    element.current.srcObject = stream;
  }, [stream]);
  return <Tag ref={element} autoPlay playsInline {...props} />;
}

/** Seconds since `isRunning` became true. */
function useElapsed(isRunning) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!isRunning) return;
    const startedAt = Date.now();
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      500,
    );
    return () => clearInterval(timer);
  }, [isRunning]);
  return seconds;
}

function Tile({ person, name, stream, media, note, isMirrored, isOwn }) {
  const hasPicture = stream && (media.video || media.screen);
  return (
    <figure
      className={[
        "call-tile",
        isOwn && "is-own",
        media.screen && "is-screen",
        isMirrored && "is-mirrored",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {hasPicture ? (
        // The sound has an element of its own, which is always there.
        <Playback kind="video" stream={stream} muted />
      ) : (
        <ChatAvatar person={{ ...person, kind: "person", online: false }} />
      )}
      <figcaption>
        {media.audio === false && <ChatIcon name="micOff" />}
        {name}
        {note && ` · ${note}`}
      </figcaption>
    </figure>
  );
}

function Incoming({ person }) {
  const { lang } = useTrainer();
  const { enter, decline } = useCall();
  const { call } = person;
  const isGroup = person.kind === "group";
  const text = call.video
    ? pick(lang, "gọi video cho bạn…", "звонит по видео…")
    : pick(lang, "gọi cho bạn…", "звонит…");
  const accept = (video) => enter(person, { video, id: call.id });
  return (
    <section
      className="call-incoming"
      role="alertdialog"
      aria-label={pick(lang, "Cuộc gọi đến", "Входящий звонок")}
    >
      <ChatAvatar person={person} />
      <div>
        <strong>{titleOf(person)}</strong>
        <p>
          {isGroup ? `${nameIn(person, call.by)} ` : ""}
          {isGroup ? pick(lang, "gọi cho nhóm…", "звонит в группу…") : text}
        </p>
      </div>
      <button
        type="button"
        className="call-button is-end"
        aria-label={pick(lang, "Từ chối", "Отклонить")}
        title={pick(lang, "Từ chối", "Отклонить")}
        onClick={() => decline(person)}
      >
        <ChatIcon name="phone" />
      </button>
      <button
        type="button"
        className="call-button is-accept"
        aria-label={pick(lang, "Trả lời bằng giọng nói", "Ответить")}
        title={pick(lang, "Trả lời bằng giọng nói", "Ответить")}
        onClick={() => accept(false)}
      >
        <ChatIcon name="phone" />
      </button>
      {call.video && (
        <button
          type="button"
          className="call-button is-accept"
          aria-label={pick(lang, "Trả lời bằng video", "Ответить с видео")}
          title={pick(lang, "Trả lời bằng video", "Ответить с видео")}
          onClick={() => accept(true)}
        >
          <ChatIcon name="video" />
        </button>
      )}
    </section>
  );
}

function Control({ icon, label, isOff, isOn, className = "", onClick }) {
  return (
    <button
      type="button"
      className={`call-button ${isOff ? "is-off" : ""} ${isOn ? "is-on" : ""} ${className}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <ChatIcon name={icon} />
    </button>
  );
}

function ActiveCall() {
  const { user, profile, lang } = useTrainer();
  const {
    person,
    call,
    peers,
    media,
    picture,
    isAlone,
    canTurn,
    isMirrored,
    leave,
    toggleCamera,
    turnCamera,
    toggleMicrophone,
    toggleScreen,
  } = useCall();
  const [isSmall, setSmall] = useState(false);
  const isTalking = peers.some((peer) => peer.connection === "connected");
  const [hasTalked, setTalked] = useState(false);
  useEffect(() => {
    if (isTalking) setTalked(true);
  }, [isTalking]);
  const seconds = useElapsed(hasTalked);
  const panel = useRef(null);
  useEffect(() => {
    if (!isSmall) panel.current.focus();
  }, [isSmall]);

  const isGroup = person.kind === "group";
  const personOf = (peerId) => {
    const id = call?.peers.find((peer) => peer.client === peerId)?.userId;
    return isGroup
      ? person.members.find((member) => member.id === id) || {
          id,
          username: nameIn(person, id),
        }
      : person;
  };
  const ringing = (call?.ringing || []).filter((id) => id !== user.id);
  const status = !call
    ? pick(lang, "Đang kết nối…", "Соединение…")
    : isAlone && ringing.length
      ? pick(lang, "Đang đổ chuông…", "Вызов…")
      : isAlone
        ? pick(lang, "Đang chờ người khác…", "Ожидание участников…")
        : hasTalked
          ? durationText(seconds)
          : pick(lang, "Đang kết nối…", "Соединение…");
  const names = {
    connecting: pick(lang, "đang kết nối…", "соединение…"),
    lost: pick(lang, "đang nối lại…", "восстановление…"),
  };
  const noteOf = ({ connection }) =>
    ["new", "connecting"].includes(connection)
      ? names.connecting
      : ["disconnected", "failed"].includes(connection)
        ? names.lost
        : "";
  return (
    <section
      ref={panel}
      tabIndex={-1}
      className={`call-screen ${isSmall ? "is-small" : ""}`}
      role="dialog"
      aria-label={pick(lang, "Cuộc gọi", "Звонок")}
    >
      <header>
        <ChatAvatar person={person} />
        <div>
          <strong>{titleOf(person)}</strong>
          <p role="status">{status}</p>
        </div>
        <button
          type="button"
          className="chat-round"
          aria-label={
            isSmall
              ? pick(lang, "Mở rộng cuộc gọi", "Развернуть звонок")
              : pick(lang, "Thu nhỏ cuộc gọi", "Свернуть звонок")
          }
          onClick={() => setSmall(!isSmall)}
        >
          <ChatIcon name={isSmall ? "expand" : "shrink"} />
        </button>
      </header>
      {!isSmall && (
        <div className="call-tiles" data-others={Math.min(peers.length, 7)}>
          {peers.map((peer) => {
            const other = personOf(peer.id);
            return (
              <Tile
                key={peer.id}
                person={other}
                name={isGroup ? nameIn(person, other.id) : titleOf(person)}
                stream={peer.stream}
                media={peer.state}
                note={noteOf(peer)}
              />
            );
          })}
          <Tile
            isOwn
            person={{
              ...user,
              avatar: profile?.avatarUrl,
              avatarFrame: profile?.avatarFrame,
            }}
            name={pick(lang, "Bạn", "Вы")}
            stream={picture}
            media={media}
            isMirrored={isMirrored}
          />
        </div>
      )}
      {!isSmall && isGroup && ringing.length > 0 && (
        <p className="call-ringing">
          {pick(lang, "Đang gọi: ", "Вызов: ")}
          {ringing.map((id) => nameIn(person, id)).join(", ")}
        </p>
      )}
      <footer>
        <Control
          icon={media.audio ? "mic" : "micOff"}
          isOff={!media.audio}
          label={
            media.audio
              ? pick(lang, "Tắt micro", "Выключить микрофон")
              : pick(lang, "Bật micro", "Включить микрофон")
          }
          onClick={toggleMicrophone}
        />
        <Control
          icon={media.video ? "video" : "videoOff"}
          isOff={!media.video}
          label={
            media.video
              ? pick(lang, "Tắt camera", "Выключить камеру")
              : pick(lang, "Bật camera", "Включить камеру")
          }
          onClick={toggleCamera}
        />
        {canTurn && !isSmall && (
          <Control
            icon="turn"
            label={pick(lang, "Đổi camera", "Сменить камеру")}
            onClick={turnCamera}
          />
        )}
        {canShareScreen() && !isSmall && (
          <Control
            icon="screen"
            isOn={media.screen}
            label={
              media.screen
                ? pick(lang, "Ngừng chia sẻ màn hình", "Остановить показ")
                : pick(lang, "Chia sẻ màn hình", "Показать экран")
            }
            onClick={toggleScreen}
          />
        )}
        <Control
          icon="phone"
          className="is-end"
          label={pick(lang, "Kết thúc cuộc gọi", "Завершить звонок")}
          onClick={leave}
        />
      </footer>
      {peers.map((peer) => (
        <Playback key={peer.id} kind="audio" stream={peer.stream} />
      ))}
    </section>
  );
}

/** The call this tab is in, and the one that rings, on every page. */
export function CallScreen() {
  const { current, person, incoming } = useCall();
  return (
    <>
      {current && person && <ActiveCall key={current.with} />}
      {incoming && <Incoming key={incoming.call.id} person={incoming} />}
    </>
  );
}
