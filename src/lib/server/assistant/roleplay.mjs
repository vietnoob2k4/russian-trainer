import { ai } from "../ai/openai-client.mjs";

const TIMEOUT_MS = 20000;

export const ROLEPLAY_SCENARIOS = {
  cafe: {
    id: "cafe",
    titleVi: "Quán cà phê",
    titleRu: "В кафе",
    opener:
      "Здра́вствуйте! Добро́ пожа́ловать в на́ше кафе́. Что бу́дете зака́зывать?",
    openerVi: "Xin chào! Chào mừng đến quán chúng tôi. Bạn muốn gọi món gì ạ?",
    hints: ["Оди́н ко́фе, пожа́луйста.", "Мо́жно меню́?", "Ско́лько э́то сто́ит?"],
    replies: [
      {
        match: /кофе|чай|капучино|латте|сок|вод/i,
        reply: "Отли́чный вы́бор! Горя́чий и́ли холо́дный? Мо́жет быть, десе́рт?",
        correction: "Gợi ý: Bạn có thể nói «Один кофе с молоком, пожалуйста».",
      },
      {
        match: /меню/i,
        reply: "Коне́чно, вот меню́. Посове́товать вам наш фирменный чай?",
        correction: "",
      },
      {
        match: /сто|счёт|счет|цен|карт/i,
        reply: "С вас три́ста рубле́й. Опла́та ка́ртой и́ли нали́чными?",
        correction:
          "Gợi ý: «Можно оплатить картой?» (Có thể trả bằng thẻ không?)",
      },
    ],
    fallback: "Хорошо́, я записа́л(а). Ещё что-нибудь жела́ете?",
  },
  shop: {
    id: "shop",
    titleVi: "Cửa hàng / Mua sắm",
    titleRu: "В магазине",
    opener: "Здра́вствуйте! Вам нужна́ по́мощь? Что вы и́щете?",
    openerVi: "Xin chào! Bạn cần giúp gì ạ? Bạn đang tìm món đồ nào?",
    hints: [
      "Ско́лько сто́ит э́та ку́ртка?",
      "Есть друго́й разме́р?",
      "Я возьму́ э́то.",
    ],
    replies: [
      {
        match: /размер|больш|маленьк|средн/i,
        reply: "Да, есть разме́ры S, M и L. Хоти́те приме́рить?",
        correction: "Gợi ý: «Где примерочная?» (Phòng thử đồ ở đâu?)",
      },
      {
        match: /сто|цен|дорог|дёшев|дешев/i,
        reply:
          "Э́та вещь сто́ит две ты́сячи рубле́й. Сего́дня ски́дка де́сять проце́нтов!",
        correction: "",
      },
      {
        match: /возьм|куп|бер/i,
        reply: "Прекра́сно! Проходи́те на ка́ссу, пожа́луйста.",
        correction: "",
      },
    ],
    fallback: "Поня́тно! Посмотри́те та́кже на э́той по́лке.",
  },
  directions: {
    id: "directions",
    titleVi: "Hỏi đường",
    titleRu: "Как пройти",
    opener: "Извини́те, вы потеря́лись? Подсказа́ть, куда́ вы идёте?",
    openerVi: "Xin lỗi, bạn bị lạc à? Để tôi chỉ đường nhé?",
    hints: [
      "Где ближа́йшее метро́?",
      "Как пройти́ к Кра́сной пло́щади?",
      "Э́то далеко́ отсю́да?",
    ],
    replies: [
      {
        match: /метро|станц/i,
        reply:
          "Иди́те пря́мо, пото́м нале́во. Метро́ бу́дет че́рез пять мину́т пешко́м.",
        correction: "",
      },
      {
        match: /далек|близк|минут/i,
        reply: "Не́т, совсе́м недалеко́ — около десяти́ мину́т пешко́м.",
        correction: "",
      },
    ],
    fallback: "Сначала иди́те пря́мо до перекрёстка, пото́м поверни́те напра́во.",
  },
  clinic: {
    id: "clinic",
    titleVi: "Bệnh viện / Hiệu thuốc",
    titleRu: "В поликлинике",
    opener: "Здра́вствуйте! На что вы жа́луетесь? Как давно́ у вас симпто́мы?",
    openerVi: "Xin chào! Bạn cảm thấy khó chịu ở đâu? Triệu chứng bao lâu rồi?",
    hints: [
      "У меня́ боли́т голова́.",
      "У меня́ высо́кая температу́ра.",
      "Что мне принима́ть?",
    ],
    replies: [
      {
        match: /голов|горл|живот|зуб|болит/i,
        reply: "По́нял. Изме́рьте температу́ру и отдохни́те сего́дня. Ну́жен реце́пт?",
        correction: "Gợi ý cấu trúc chuẩn: «У меня болит + danh từ cách 1».",
      },
      {
        match: /температур|кашел|насморк/i,
        reply: "Пейте бо́льше тёплой воды́ и принима́йте лека́рство по́сле еды́.",
        correction: "",
      },
    ],
    fallback: "Я вы́пишу вам рекоменда́ции. Не волну́йтесь, скоро ста́нет лу́чше!",
  },
};

const SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string" },
    replyVi: { type: "string" },
    correction: { type: "string" },
    hints: { type: "array", items: { type: "string" } },
  },
  required: ["reply", "replyVi", "correction", "hints"],
  additionalProperties: false,
};

export async function runRoleplay(
  { scenarioId, text, history = [] },
  env = {},
) {
  const scenario = ROLEPLAY_SCENARIOS[scenarioId] || ROLEPLAY_SCENARIOS.cafe;
  const userText = String(text || "")
    .trim()
    .slice(0, 400);
  if (!userText) {
    return {
      mode: "roleplay",
      scenario: scenario.id,
      titleVi: scenario.titleVi,
      titleRu: scenario.titleRu,
      reply: scenario.opener,
      replyVi: scenario.openerVi,
      correction: "",
      hints: scenario.hints,
      engine: "offline",
    };
  }
  if (env.OPENAI_API_KEY) {
    try {
      const data = await ai(
        env,
        `You are roleplaying a friendly native Russian speaker in the scenario "${scenario.titleRu}". Reply in natural Russian (1-2 short sentences with stress marks if helpful). Translate your reply into Vietnamese in "replyVi". Gently point out any grammar mistakes from the learner in Vietnamese inside "correction" (or "" if good). Offer 2-3 short Russian reply hints in "hints".`,
        {
          scenario: scenario.id,
          recent: Array.isArray(history) ? history.slice(-6) : [],
          learner: userText,
        },
        SCHEMA,
        { timeoutMs: TIMEOUT_MS },
      );
      return {
        mode: "roleplay",
        scenario: scenario.id,
        titleVi: scenario.titleVi,
        titleRu: scenario.titleRu,
        engine: "ai",
        ...data,
      };
    } catch {
      /* Fallback to guided offline reply below. */
    }
  }
  const hit = scenario.replies.find((r) => r.match.test(userText));
  return {
    mode: "roleplay",
    scenario: scenario.id,
    titleVi: scenario.titleVi,
    titleRu: scenario.titleRu,
    reply: hit?.reply || scenario.fallback,
    replyVi: "",
    correction: hit?.correction || "",
    hints: scenario.hints,
    engine: "offline",
  };
}
