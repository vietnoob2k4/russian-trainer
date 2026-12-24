import test from "node:test";
import assert from "node:assert/strict";
import {
  createBagOfWords,
  fold,
  wordsOf,
} from "../src/lib/server/assistant/bag-of-words.mjs";
import { createAssistant } from "../src/lib/server/assistant/assistant.mjs";
import { topics } from "../src/lib/server/assistant/knowledge.mjs";
import { directionOf } from "../src/lib/server/assistant/translator.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { getSeedBlogDocuments } from "../src/lib/shared/blog-seed-catalog.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

// Real ways to ask, with and without accents. The marks in assistant.mjs were
// tuned on these: run this test after changing the knowledge or the marks.
const QUESTIONS = {
  community: [
    "đăng bài ở chỗ nào vậy",
    "lam sao de ket ban voi nguoi khac",
    "cộng đồng có gì",
    "как добавить друга",
  ],
  start: [
    "em mới tập tành học tiếng nga thì phải làm gì trước ạ",
    "moi hoc tieng nga nen bat dau tu dau",
    "newbie thì học cái gì đầu tiên",
  ],
  next_step: [
    "giờ mình nên ôn phần nào đây",
    "tu van giup toi nen hoc gi",
    "hôm nay mình học gì đây",
  ],
  modes: [
    "thi với luyện tập khác nhau chỗ nào",
    "che do thi co xem dap an ko",
    "chế độ thi khác gì",
  ],
  cases: [
    "tiếng nga có mấy cách",
    "bien cach kho qua giai thich giup",
    "сколько падежей в русском",
    "giải thích các cách giúp em",
  ],
  case_4: [
    "khi nào thì dùng cách 4",
    "tai sao книгу ma khong phai книга",
    "đối tượng trực tiếp đuôi gì",
  ],
  case_2: [
    "sau нет thì chia cách mấy",
    "когда используется родительный",
    "khi phủ định thì danh từ chia cách gì",
    "много đi với cách nào",
  ],
  case_3: [
    "nói tuổi thì dùng cách mấy",
    "gọi điện cho ai đó dùng cách mấy",
    "мне нравится nghĩa là sao, dùng cách nào",
  ],
  case_5: ["đi cùng bạn thì dùng cách nào", "viết bằng bút chì dùng cách nào"],
  case_6: [
    "ở trường dùng в hay на",
    "cach 6",
    "cuốn sách ở trên bàn dùng giới từ gì",
  ],
  aspect: [
    "khác nhau giữa читать và прочитать",
    "the hoan thanh dung khi nao",
    "в чём разница между совершенным и несовершенным видом",
    "phân biệt động từ hoàn thành với chưa hoàn thành",
    "когда использовать совершенный вид",
    "прочитать là thể gì",
  ],
  motion: [
    "phân biệt ехать với ездить",
    "động từ đi lại trong tiếng nga",
    "идти или ходить",
  ],
  gender: [
    "làm sao biết danh từ là giống đực hay giống cái",
    "кофе là giống đực à",
    "какого рода слово кофе",
  ],
  plural: ["chuyển danh từ sang số nhiều", "danh từ số nhiều đuôi и"],
  conjugation: ["cách chia động từ говорить", "chia động từ nhóm 2"],
  tenses: ["nói về tương lai thế nào", "thì quá khứ chia sao"],
  numbers: ["5 рублей hay 5 рубля", "2 với 3 thì danh từ chia sao"],
  alphabet: ["có bao nhiêu chữ cái trong tiếng nga", "bảng chữ cái"],
  stress: ["biết trọng âm ở đâu", "đặt trọng âm sai có sao không"],
  reduction: ["sao молоко không đọc chữ о"],
  signs: ["ь dùng để làm gì", "dấu cứng đọc thế nào"],
  sibilants: ["щ phát âm sao"],
  vocabulary: [
    "mình hay quên từ mới",
    "как лучше учить слова",
    "làm thế nào để thuộc từ vựng",
    "mỗi ngày nên học bao nhiêu từ",
  ],
  listening: [
    "nghe người nga nói không kịp",
    "nghe tiếng nga không hiểu gì hết",
  ],
  speaking: ["em sợ nói sai quá", "không dám mở miệng nói"],
  motivation: ["nản quá không muốn học nữa", "chán học quá"],
  password: [
    "quên pass thì sao",
    "đăng nhập bị khóa 15 phút",
    "не помню пароль",
    "mình quên mật khẩu rồi",
    "забыла пароль что делать",
    "tài khoản của em bị khóa",
  ],
  account: [
    "đăng ký tài khoản kiểu gì",
    "web này có mất tiền ko",
    "học ở đây có mất tiền không",
  ],
  keyboard: [
    "làm sao gõ được chữ nga trên điện thoại",
    "không có bàn phím nga thì gõ kiểu gì",
  ],
  history: ["coi lại mấy bài cũ", "xem lại câu làm sai"],
  library: ["đề có sẵn nằm chỗ nào", "muốn lấy đề ngẫu nhiên"],
  create_exam: ["giáo viên tạo đề bằng ai", "sao em không tạo đề được"],
  teacher_chat: ["muốn nhắn tin với cô giáo", "cho mình gặp giáo viên"],
  feedback: ["đáp án câu này sai, báo ở đâu", "web bị lỗi"],
  appearance: [
    "đổi sang giao diện tết",
    "đổi sang chủ đề halloween",
    "đổi theme",
    "đổi trang sang tiếng nga",
  ],
  levels: ["A1 với B2 khác gì nhau", "A2 với B1 khác nhau chỗ nào"],
  level_b1: ["B1 cần học những gì"],
  level_a2: ["а2 что нужно"],
  torfl: ["có thi lấy chứng chỉ torfl không", "muốn thi chứng chỉ thì sao"],
  how_long: [
    "bao lâu thì đạt B1",
    "mỗi ngày mình học nửa tiếng thì có đủ không",
  ],
  progress: ["điểm của tôi thế nào", "mình được mấy điểm rồi"],
  article: [
    "gọi món ở nhà hàng",
    "đi tàu điện ngầm ở moskva",
    "mua thuốc ở hiệu thuốc",
    "check in khách sạn",
    "thành ngữ tục ngữ nga",
    "đặt phòng khách sạn",
  ],
  confusing: ["từ dễ nhầm lẫn"],
  phrase: [
    "chúc mừng sinh nhật tiếng nga là gì",
    "cảm ơn tiếng nga nói thế nào",
    "dịch câu tôi yêu bạn sang tiếng nga",
    "спасибо nghĩa là gì",
    "con mèo tiếng nga là gì",
    "как по-вьетнамски будет хлеб",
    "chúc mừng năm mới tiếng nga nói sao",
    "tạm biệt trong tiếng nga là gì",
    '"я тебя люблю" nghĩa là gì',
    "xin lỗi trong tiếng nga nói thế nào",
    "как по-русски con chó",
    "gia đình tiếng nga là gì",
  ],
  hello: ["chào em"],
  thanks: ["cám ơn nhé", "спасибо тебе"],
  who: ["bạn là chatgpt à", "em là robot hả"],
  adjectives: ["tính từ đi với danh từ giống cái"],
  intonation: ["câu hỏi thì lên giọng ở đâu"],
  conditional: ["если бы dùng sao"],
  formal: ["nói với thầy giáo thì dùng ты hay вы"],
  practice: ["muốn làm bài tập thì vào đâu"],
  scoring: ["ai chấm bài nói có đúng không"],
  hints: ["gợi ý nằm ở đâu"],
  profile: ["thay ảnh đại diện"],
  in_russia: ["hỏi đường ở nga"],
  translate: [
    "masha dịch được không",
    "bật chế độ dịch kiểu gì",
    "как включить перевод",
  ],
  level_b2: ["что надо знать для B2"],
  motion_prefixes: ["прийти và уйти khác gì"],
  voicing: ["sao друг lại đọc là друк"],
  bye: ["пока пока"],
};
const OFF_TOPIC = [
  "thời tiết hôm nay thế nào",
  "giá vàng bao nhiêu",
  "viết code python giúp tôi",
  "ai là tổng thống mỹ",
  "nấu phở bò",
  "asdfgh qwerty",
  "bóng đá tối nay mấy giờ",
  "какая сегодня погода",
  "máy tính xách tay tiếng nga là gì",
  "hà nội có gì chơi",
  "mua iphone ở đâu rẻ",
  "giải phương trình bậc 2",
  "học tiếng hàn thế nào",
  "thủ đô của pháp",
  "сколько стоит билет в кино",
  "chơi game gì hay",
  "bệnh cúm uống thuốc gì",
  "crush không trả lời tin nhắn",
  "кто выиграл матч",
];

const langOf = (text) => (/^[а-яё\d ,?-]+$/i.test(text) ? "ru" : "vi-ru");
const assistant = createAssistant();
const ask = (text, options) =>
  assistant.answer({ text, lang: langOf(text), ...options });

test("words are compared without accents, stress marks and case endings", () => {
  assert.equal(fold("Đuôi CÁCH, за́мок!"), "duoi cach замок");
  assert.equal(fold("й ё"), "й е", "й is a letter of its own");
  assert.deepEqual(wordsOf("рубля рублей"), ["рубл", "рубл"]);
  assert.deepEqual(wordsOf("thì của và"), [], "stop words say nothing");
});

test("bag of words ranks by shared words, whatever their order", () => {
  const bag = createBagOfWords([
    { text: "đổi mật khẩu" },
    { text: "đổi giao diện" },
    { text: "глаголы движения" },
  ]);
  assert.equal(bag.search("mật khẩu đổi sao")[0].document.text, "đổi mật khẩu");
  assert.equal(
    bag.search("глаголи движения")[0].document.text,
    "глаголы движения",
  );
  const [exact] = bag.search("đổi giao diện");
  assert.ok(exact.score > 0.99 && exact.coverage === 1);
  assert.ok(bag.search("đổi giao diện tủ lạnh")[0].score < exact.score);
  assert.deepEqual(bag.search("zzz"), []);
});

test("the assistant understands everyday questions", async () => {
  const wrong = [];
  let total = 0;
  for (const [tag, texts] of Object.entries(QUESTIONS))
    for (const text of texts) {
      total++;
      const answer = await ask(text);
      if (answer.tag !== tag) wrong.push(`${text}: ${answer.tag}, not ${tag}`);
    }
  assert.ok(wrong.length / total <= 0.03, wrong.join("\n"));
});

test("the assistant admits when it does not know", async () => {
  for (const text of OFF_TOPIC) {
    const answer = await ask(text);
    assert.equal(answer.tag, "unknown", text);
    assert.ok(answer.suggestions.length, text);
  }
});

test("every topic is complete and its button leads back to it", async () => {
  const tags = new Set(topics.map((topic) => topic.tag));
  const slugs = new Set(getSeedBlogDocuments().map((post) => post.slug));
  assert.equal(tags.size, topics.length);
  for (const topic of topics) {
    for (const next of topic.next) assert.ok(tags.has(next), next);
    for (const link of topic.links || [])
      if (typeof link === "string") assert.ok(slugs.has(link), link);
    for (const [i, lang] of ["vi-ru", "ru"].entries()) {
      const answer = await ask(topic.title[i], { lang });
      assert.equal(answer.tag, topic.tag, topic.title[i]);
      assert.ok(answer.text.length > 10);
      if (lang === "ru")
        assert.doesNotMatch(answer.text, /[ăđơưạảấầậếệịọộớợụứự]/i, topic.tag);
    }
  }
});

test("advice follows the learner's own results", async () => {
  const user = { id: "u1", role: "student" };
  const stats = (levelStats) => ({
    getStats: async () => ({
      totalCount: 3,
      averageScore: 70,
      activeDays: 2,
      levelStats,
    }),
  });
  const passed = await ask("mình nên học gì tiếp", {
    user,
    store: stats([
      { level: "A1", count: 3, best: 88 },
      { level: "A2", count: 0, best: 0 },
    ]),
  });
  assert.match(passed.text, /88\/100.*học A2/);
  const failed = await ask("mình nên học gì tiếp", {
    user,
    store: stats([{ level: "A1", count: 3, best: 55 }]),
    profile: { getProfile: async () => ({ targetLevel: "B1" }) },
  });
  assert.match(failed.text, /luyện thêm A1[\s\S]*Mục tiêu của bạn: B1/);
  const guest = await ask("kết quả học của tôi");
  assert.match(guest.text, /đăng nhập/);
  assert.deepEqual(guest.links, [{ href: "/login", label: "Đăng nhập" }]);
});

test("an unavailable database does not silence the assistant", async () => {
  const broken = () => Promise.reject(new Error("offline"));
  const answer = await ask("mình nên học gì tiếp", {
    user: { id: "u1", role: "student" },
    blog: { listPublic: broken },
    store: { getStats: broken },
    profile: { getProfile: broken },
  });
  assert.equal(answer.tag, "next_step");
});

test("a phrase she does not know is sent to the translator", async () => {
  const text = "máy tính xách tay tiếng nga là gì";
  const answer = await ask(text);
  assert.match(answer.text, /chuyển sang “Dịch”/);
  const without = await ask(text, { translates: false });
  assert.equal(without.tag, "unknown");
  assert.doesNotMatch(without.text, /Dịch/);
});

test("the alphabet decides the direction of a translation", () => {
  assert.equal(directionOf("Где вокзал?"), "ru-vi");
  assert.equal(directionOf("nhà ga ở đâu"), "vi-ru");
  assert.equal(directionOf("Я купил iPhone в Ханое"), "ru-vi");
  assert.equal(directionOf("từ книга dùng ở cách mấy"), "vi-ru");
  assert.equal(directionOf("123 ?!"), null);
});

test("/api/assistant translates for people with an account", async (t) => {
  const { db } = fakeDatabase();
  const accounts = createAccountStore(db);
  const password = "assistant-password";
  const backend = (env) =>
    createBackend({
      service: { fetch: async () => new Response("ok") },
      env,
      requireAccounts: true,
      databaseSettings: { username: "db", password: "db-password" },
      connect: async () => ({
        accounts,
        admin: createAdminStore(db),
        store: {},
        forUser: (id) => createExamStore(db, `app-user:${id}`),
        close: async () => {},
      }),
    });
  const app = backend({ OPENAI_API_KEY: "test" });
  const unpaid = backend({});
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    return Promise.all([app.close(), unpaid.close()]);
  });
  await accounts.setup({
    teacher: { username: "admin", password },
    student: { username: "anna", password },
  });
  const cookie = `russo.account=${await accounts.createSession(await accounts.login({ username: "anna", password }))}`;
  const origin = "http://localhost:4173";
  const post = (text, headers = { cookie }, to = app) =>
    to.fetch(
      new Request(`${origin}/api/assistant`, {
        method: "POST",
        headers: { origin, "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ text, mode: "translate", lang: "vi-ru" }),
      }),
    );

  const sent = [];
  let fail = null;
  globalThis.fetch = async (url, options) => {
    if (fail instanceof Error) throw fail;
    if (fail) return Response.json({ error: { code: fail.code } }, fail);
    const body = JSON.parse(options.body);
    sent.push(body);
    const { text } = JSON.parse(body.input);
    return Response.json({
      status: "completed",
      output: [
        {
          content: [
            {
              type: "output_text",
              text: JSON.stringify({ translation: ` [${text}] ` }),
            },
          ],
        },
      ],
    });
  };

  assert.equal((await post("Где вокзал?", {})).status, 403, "guests");
  assert.equal(
    (await post("Где вокзал?", { cookie }, unpaid)).status,
    503,
    "no key",
  );
  assert.equal((await post(5)).status, 400);
  assert.equal((await post("123")).status, 400);
  assert.equal((await post("я".repeat(1001))).status, 400);
  assert.equal(sent.length, 0, "a refused text is never sent");

  const russian = await post("Где вокзал?");
  assert.equal(russian.status, 200);
  assert.deepEqual(await russian.json(), {
    direction: "ru-vi",
    source: "Где вокзал?",
    translation: "[Где вокзал?]",
  });
  assert.match(sent[0].instructions, /from Russian into Vietnamese/);
  assert.equal(sent[0].store, false);
  assert.equal(
    (await (await post(" nhà ga ở đâu\n")).json()).direction,
    "vi-ru",
  );
  assert.match(sent[1].instructions, /from Vietnamese into Russian/);

  await Promise.all([post("Где вокзал?"), post("Привет"), post("Привет")]);
  assert.equal(sent.length, 3, "the same text is translated once");

  fail = new TypeError("fetch failed");
  const offline = await post("Пока");
  assert.equal(offline.status, 502);
  assert.doesNotMatch((await offline.json()).error, /fetch/);
  fail = { status: 401, code: "expired_secret_key" };
  const expired = await post("Пока");
  assert.equal(expired.status, 502);
  assert.match((await expired.json()).error, /khóa OpenAI.*hết hạn/);
  fail = null;
  assert.equal((await post("Пока")).status, 200, "a failure is not remembered");

  let last;
  for (let i = 0; i < 15; i++) last = await post("Привет");
  assert.equal(last.status, 429);
});

test("/api/assistant answers guests, hides closed pages and limits use", async (t) => {
  const { db } = fakeDatabase();
  const accounts = createAccountStore(db);
  const password = "assistant-password";
  const app = createBackend({
    service: { fetch: async () => new Response("ok") },
    env: {},
    requireAccounts: true,
    databaseSettings: { username: "db", password: "db-password" },
    connect: async () => ({
      accounts,
      admin: createAdminStore(db),
      store: {},
      forUser: (id) => createExamStore(db, `app-user:${id}`),
      close: async () => {},
    }),
  });
  t.after(() => app.close());
  await accounts.setup({
    teacher: { username: "admin", password },
    student: { username: "anna", password },
  });
  const cookieOf = async (username) =>
    `russo.account=${await accounts.createSession(await accounts.login({ username, password }))}`;
  const origin = "http://localhost:4173";
  const post = (body, cookie = "") =>
    app.fetch(
      new Request(`${origin}/api/assistant`, {
        method: "POST",
        headers: { origin, "Content-Type": "application/json", cookie },
        body: JSON.stringify(body),
      }),
    );
  const hrefs = async (text, cookie) =>
    (await (await post({ text, lang: "vi-ru" }, cookie)).json()).links.map(
      (link) => link.href,
    );

  const hello = await post({ text: "", lang: "vi-ru" });
  assert.equal(hello.status, 200);
  assert.equal((await hello.json()).suggestions.length, 3);

  const question = "quản lý tài khoản và vai trò ở đâu";
  assert.deepEqual(await hrefs(question), []);
  assert.deepEqual(await hrefs(question, await cookieOf("anna")), []);
  assert.ok(
    (await hrefs(question, await cookieOf("admin"))).includes("/admin/users"),
  );

  const progress = await post(
    { text: "kết quả học của tôi" },
    await cookieOf("anna"),
  );
  assert.match((await progress.json()).text, /chưa làm bài nào/);

  assert.equal((await post({ text: 5 })).status, 400);
  assert.equal((await post({ text: "a".repeat(401) })).status, 400);
  assert.equal(
    (await app.fetch(new Request(`${origin}/api/assistant`))).status,
    405,
  );
  let last;
  for (let i = 0; i < 40; i++) last = await post({ text: "cách 4" });
  assert.equal(last.status, 429);
});
