"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { downloadUrl, fileUrl } from "@/lib/client/chat-media";
import { sizeText } from "@/lib/client/chat-text";
import { pick } from "@/lib/shared/i18n";
import { ChatDialog } from "./chat-dialog";
import { ChatIcon } from "./chat-icon";
import { ChatVoice } from "./chat-voice";

const isPicture = (file) => file.kind === "image" || file.kind === "video";
// Pictures of the community come with an address of their own.
const urlOf = (file) => file.url || fileUrl(file.id);

/** One picture or video at a time, with the ones before and after it. */
export function ChatViewer({ files, start, onClose }) {
  const { lang } = useTrainer();
  const [index, setIndex] = useState(start);
  const file = files[index];
  const move = (step) =>
    setIndex((old) => (old + step + files.length) % files.length);
  return (
    <ChatDialog
      className="is-viewer"
      title={
        files.length > 1
          ? `${file.name} (${index + 1}/${files.length})`
          : file.name
      }
      onClose={onClose}
    >
      <div
        className="chat-viewer"
        onKeyDown={(e) => {
          if (file.kind === "video" || files.length < 2) return;
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
      >
        {file.kind === "video" ? (
          <video key={file.id} src={urlOf(file)} controls autoPlay />
        ) : (
          <img key={file.id} src={urlOf(file)} alt={file.name} />
        )}
        {files.length > 1 && (
          <>
            <button
              type="button"
              className="chat-round is-previous"
              aria-label={pick(lang, "Ảnh trước", "Предыдущее фото")}
              onClick={() => move(-1)}
            >
              <ChatIcon name="previous" />
            </button>
            <button
              type="button"
              className="chat-round is-next"
              aria-label={pick(lang, "Ảnh sau", "Следующее фото")}
              onClick={() => move(1)}
            >
              <ChatIcon name="next" />
            </button>
          </>
        )}
      </div>
      <footer>
        <a className="chat-button" href={`${urlOf(file)}?download`} download>
          <ChatIcon name="download" />
          {pick(lang, "Tải xuống", "Скачать")} · {sizeText(file.size)}
        </a>
      </footer>
    </ChatDialog>
  );
}

/** Small pictures that open in the viewer. */
export function ChatPictures({ files, className = "" }) {
  const { lang } = useTrainer();
  const [open, setOpen] = useState(null);
  const [only] = files;
  const isAlone = files.length === 1 && only.width && only.height;
  return (
    <div
      className={`chat-pictures ${isAlone ? "is-alone" : ""} ${className}`}
      data-count={Math.min(files.length, 3)}
    >
      {files.map((file, i) => (
        <button
          key={file.id}
          type="button"
          aria-label={
            file.kind === "video"
              ? pick(lang, `Mở video ${file.name}`, `Видео ${file.name}`)
              : pick(lang, `Xem ảnh ${file.name}`, `Фото ${file.name}`)
          }
          // Keeps its place while the picture is still loading.
          style={
            isAlone
              ? {
                  aspectRatio: `${file.width} / ${file.height}`,
                  "--width": `${file.width}px`,
                  "--ratio": file.width / file.height,
                }
              : undefined
          }
          onClick={() => setOpen(i)}
        >
          {file.kind === "video" ? (
            <>
              <video
                src={`${fileUrl(file.id)}#t=0.1`}
                preload="metadata"
                muted
                playsInline
                tabIndex={-1}
              />
              <span className="chat-play">
                <ChatIcon name="play" />
              </span>
            </>
          ) : (
            <img src={fileUrl(file.id)} alt="" loading="lazy" />
          )}
        </button>
      ))}
      {open !== null && (
        <ChatViewer files={files} start={open} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

export function ChatFileLink({ file }) {
  return (
    <a className="chat-file" href={downloadUrl(file.id)} download>
      <ChatIcon name="file" />
      <span>
        <strong>{file.name}</strong>
        <small>{sizeText(file.size)}</small>
      </span>
      <ChatIcon name="download" />
    </a>
  );
}

/** Everything attached to one message. */
export function ChatFiles({ files }) {
  const pictures = files.filter(isPicture);
  return (
    <>
      {pictures.length > 0 && <ChatPictures files={pictures} />}
      {files
        .filter((file) => !isPicture(file))
        .map((file) =>
          file.kind === "audio" ? (
            <ChatVoice key={file.id} file={file} />
          ) : (
            <ChatFileLink key={file.id} file={file} />
          ),
        )}
    </>
  );
}
