import { pick } from "@/lib/shared/i18n";
import { socialPath } from "@/lib/shared/social";

const postUrl = ({ slug }) => `/admin/posts/${encodeURIComponent(slug)}`;
const feedbackUrl = () => "/feedback";
const assignmentsUrl = () => "/assignments";
const day = (dueAt) => dueAt.split("-").reverse().join("/");
const dueText = ({ className, dueAt }, lang) =>
  [
    className,
    dueAt && pick(lang, `Hạn nộp: ${day(dueAt)}`, `Сдать до ${day(dueAt)}`),
  ]
    .filter(Boolean)
    .join(" · ");

const socialPostUrl = ({ post, comment }) => socialPath({ post, comment });
const socialUserUrl = ({ user }) => socialPath({ user });

/**
 * How each kind looks: symbol, heading (Vietnamese, Russian), page, and where
 * `data` holds no ready text, the title and the text made from it. An `alert`
 * asks for something to be done: its popup stays until it is dealt with.
 */
const KINDS = {
  announcement: {
    symbol: "📣",
    heading: ["Thông báo chung", "Объявление"],
  },
  assignment_new: {
    symbol: "📚",
    heading: ["Bài tập mới", "Новое задание"],
    text: dueText,
    url: assignmentsUrl,
  },
  assignment_due: {
    symbol: "⏰",
    heading: ["Sắp đến hạn nộp bài", "Скоро срок сдачи"],
    tone: "warning",
    alert: true,
    text: dueText,
    url: assignmentsUrl,
  },
  assignment_overdue: {
    symbol: "⚠️",
    heading: ["Bài tập đã quá hạn", "Срок сдачи прошёл"],
    tone: "danger",
    alert: true,
    text: dueText,
    url: assignmentsUrl,
  },
  assignment_closed: {
    symbol: "📊",
    heading: ["Bài đã giao hết hạn nộp", "Срок задания истёк"],
    text: ({ className, done, total }, lang) =>
      `${className} · ${pick(lang, `Đã nộp ${done}/${total} học viên`, `Сдали: ${done} из ${total}`)}`,
    url: () => "/admin/classes",
  },
  assignment_graded: {
    symbol: "✅",
    heading: [
      "Bài làm đã được giáo viên chấm",
      "Преподаватель проверил работу",
    ],
    tone: "info",
    text: ({ className, score }, lang) =>
      [
        className,
        Number.isFinite(score)
          ? pick(lang, `Điểm tổng: ${score}/100`, `Итоговый балл: ${score}/100`)
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    url: ({ attemptId }) =>
      attemptId ? `/history/${encodeURIComponent(attemptId)}` : "/history",
  },
  vocab_due: {
    symbol: "🃏",
    heading: ["Nhắc ôn tập từ vựng", "Пора повторить слова"],
    tone: "info",
    title: ({ count }, lang) =>
      pick(
        lang,
        `Hôm nay có ${count} từ vựng đến hạn ôn tập SM-2`,
        `Сегодня к повторению (SM-2): ${count} слов`,
      ),
    url: () => "/vocab",
  },
  posts_waiting: {
    symbol: "⏳",
    heading: ["Bài viết chờ duyệt quá lâu", "Статьи долго ждут проверки"],
    tone: "warning",
    alert: true,
    title: ({ total }, lang) =>
      pick(
        lang,
        `${total} bài viết đã chờ duyệt hơn 3 ngày`,
        `Ждут проверки больше 3 дней: ${total}`,
      ),
    url: () => "/admin/posts",
  },
  feedback_waiting: {
    symbol: "⏳",
    heading: ["Góp ý chờ xử lý quá lâu", "Отзывы долго ждут ответа"],
    tone: "warning",
    alert: true,
    title: ({ total }, lang) =>
      pick(
        lang,
        `${total} góp ý chưa được xử lý hơn 3 ngày`,
        `Ждут ответа больше 3 дней: ${total}`,
      ),
    url: () => "/admin/feedback",
  },
  feedback_new: {
    symbol: "💡",
    heading: ["Có góp ý mới", "Новый отзыв"],
    url: () => "/admin/feedback",
  },
  feedback_reply: {
    symbol: "💬",
    heading: ["Góp ý của bạn được trả lời", "Ответ на ваш отзыв"],
    url: feedbackUrl,
  },
  feedback_done: {
    symbol: "✅",
    heading: ["Góp ý của bạn đã được xử lý", "Ваш отзыв обработан"],
    url: feedbackUrl,
  },
  post_submitted: {
    symbol: "📝",
    heading: ["Bài viết chờ duyệt", "Статья ждёт проверки"],
    url: postUrl,
  },
  post_approve: {
    symbol: "✅",
    heading: ["Bài viết của bạn được duyệt", "Ваша статья одобрена"],
    url: postUrl,
  },
  post_reject: {
    symbol: "↩️",
    heading: ["Bài viết của bạn bị từ chối", "Ваша статья отклонена"],
    tone: "warning",
    url: postUrl,
  },
  post_hide: {
    symbol: "🙈",
    heading: ["Bài viết của bạn bị ẩn", "Ваша статья скрыта"],
    tone: "warning",
    url: postUrl,
  },
  // The community of the blog.
  social_react: {
    symbol: ({ emoji }) => emoji || "👍",
    heading: ["Bày tỏ cảm xúc về bài của bạn", "Реакция на вашу запись"],
    url: socialPostUrl,
  },
  social_comment: {
    symbol: "💬",
    heading: ["Bình luận mới", "Новый комментарий"],
    url: socialPostUrl,
  },
  social_reply: {
    symbol: "↩️",
    heading: ["Trả lời bình luận của bạn", "Ответ на ваш комментарий"],
    url: socialPostUrl,
  },
  social_mention: {
    symbol: "🏷️",
    heading: ["Nhắc đến bạn", "Вас упомянули"],
    url: socialPostUrl,
  },
  social_tag: {
    symbol: "👥",
    heading: ["Gắn thẻ bạn trong bài viết", "Вас отметили в записи"],
    url: socialPostUrl,
  },
  social_share: {
    symbol: "🔁",
    heading: ["Chia sẻ bài của bạn", "Вашей записью поделились"],
    url: socialPostUrl,
  },
  social_comment_react: {
    symbol: ({ emoji }) => emoji || "👍",
    heading: [
      "Bày tỏ cảm xúc về bình luận của bạn",
      "Реакция на ваш комментарий",
    ],
    url: socialPostUrl,
  },
  social_story_react: {
    symbol: ({ emoji }) => emoji || "👍",
    heading: ["Bày tỏ cảm xúc về tin của bạn", "Реакция на вашу историю"],
    url: socialUserUrl,
  },
  social_friend_ask: {
    symbol: "👋",
    heading: ["Lời mời kết bạn", "Заявка в друзья"],
    url: () => socialPath({ view: "friends" }),
  },
  social_friend_yes: {
    symbol: "🤝",
    heading: ["Đã chấp nhận lời mời kết bạn", "Заявка в друзья принята"],
    url: socialUserUrl,
  },
  social_report: {
    symbol: "🚩",
    heading: ["Nội dung bị báo cáo", "Жалоба на запись"],
    tone: "warning",
    url: () => socialPath({ view: "reports" }),
  },
  social_removed: {
    symbol: "🗑️",
    heading: ["Nội dung của bạn đã bị gỡ", "Ваша запись удалена"],
    tone: "warning",
  },
};
const UNKNOWN = { symbol: "🔔", heading: ["Thông báo", "Уведомление"] };

/** What to show for one notification, in the language in use. */
export function describe({ kind, data }, lang) {
  const { symbol, heading, tone, alert, title, text, url } =
    KINDS[kind] || UNKNOWN;
  return {
    symbol: typeof symbol === "function" ? symbol(data) : symbol,
    tone: tone || "info",
    alert: !!alert,
    heading: pick(lang, ...heading) + (data.by ? ` · ${data.by}` : ""),
    title: title
      ? title(data, lang)
      : pick(lang, data.title, data.titleRu || data.title),
    text: text ? text(data, lang) : data.text,
    url: url?.(data),
  };
}
