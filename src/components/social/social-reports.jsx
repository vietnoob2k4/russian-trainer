"use client";

import { useCallback, useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatIcon } from "@/components/chat/chat-icon";
import { ChatSticker } from "@/components/chat/chat-sticker";
import { pick } from "@/lib/shared/i18n";
import { REPORT_REASONS } from "@/lib/shared/social";
import { SocialMedia } from "./social-media";
import { Ago, Face, Notice, PersonName } from "./social-parts";
import { PostCard } from "./social-post";
import { useSocial } from "./social-provider";
import { SocialText } from "./social-text";

function ReportedComment({ comment }) {
  const { personOf } = useSocial();
  const { by, text, sticker, files } = comment;
  return (
    <div className="social-comment">
      <Face id={by} />
      <div className="social-bubble">
        <PersonName id={by} />
        {text && <SocialText text={text} />}
        {sticker && <ChatSticker id={sticker} />}
        {files && <SocialMedia files={files} by={personOf(by).username} />}
      </div>
    </div>
  );
}

/** What was reported, for those who decide about it. */
export function Reports() {
  const { lang } = useTrainer();
  const { act, change, addPosts, refreshHome, home } = useSocial();
  const [reports, setReports] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const answer = await act("reports");
      addPosts(answer.reports.map(({ post }) => post));
      setReports(answer.reports);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [act, addPosts]);
  // New ones raise the number in the menu.
  useEffect(() => void load(), [load, home.reports]);

  async function close({ post, comment }, remove) {
    if (
      remove &&
      !window.confirm(
        pick(
          lang,
          "Gỡ nội dung này với mọi người? Tác giả sẽ nhận được thông báo.",
          "Удалить это для всех? Автор получит уведомление.",
        ),
      )
    )
      return;
    const answer = await change("close-report", {
      post: post.id,
      comment: comment?.id,
      remove,
    });
    if (!answer) return;
    await load();
    void refreshHome();
  }
  if (error)
    return (
      <Notice icon="flag" title={error}>
        <button type="button" className="social-button" onClick={load}>
          {pick(lang, "Thử lại", "Повторить")}
        </button>
      </Notice>
    );
  if (!reports)
    return (
      <p className="social-hint" role="status">
        {pick(lang, "Đang tải…", "Загрузка…")}
      </p>
    );
  if (!reports.length)
    return (
      <Notice
        icon="done"
        title={pick(lang, "Không có báo cáo nào", "Жалоб нет")}
      />
    );
  return reports.map((report) => {
    const { post, comment, by, createdAt } = report;
    return (
      <section
        key={comment?.id || post.id}
        className="social-report"
        aria-label={pick(lang, "Báo cáo", "Жалоба")}
      >
        <div className="social-card social-report-head">
          <strong>
            <ChatIcon name="flag" />
            {comment
              ? pick(lang, "Bình luận bị báo cáo", "Жалоба на комментарий")
              : pick(lang, "Bài viết bị báo cáo", "Жалоба на запись")}
            <Ago value={createdAt} />
          </strong>
          <ul>
            {by.map(({ id, reason, text }) => (
              <li key={id}>
                <PersonName id={id} />: {pick(lang, ...REPORT_REASONS[reason])}
                {text && ` — “${text}”`}
              </li>
            ))}
          </ul>
          {comment && <ReportedComment comment={comment} />}
          <div className="social-buttons">
            <button
              type="button"
              className="social-button"
              onClick={() => close(report, false)}
            >
              <ChatIcon name="done" />
              {pick(lang, "Giữ lại", "Оставить")}
            </button>
            <button
              type="button"
              className="social-button is-danger"
              onClick={() => close(report, true)}
            >
              <ChatIcon name="clear" />
              {pick(lang, "Gỡ bỏ", "Удалить")}
            </button>
          </div>
        </div>
        <PostCard id={post.id} />
      </section>
    );
  });
}
