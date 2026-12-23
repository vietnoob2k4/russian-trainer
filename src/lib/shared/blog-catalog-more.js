const article = ({
  slug,
  category,
  categoryLabel,
  categoryLabelRu,
  level,
  readTimeVi,
  readTimeRu,
  date,
  previewRu,
  vi,
  ru,
}) => ({
  slug,
  category,
  categoryLabel,
  categoryLabelRu,
  level,
  readTimeVi,
  readTimeRu,
  date,
  featured: false,
  published: true,
  previewRu,
  titleVi: vi.title,
  excerptVi: vi.excerpt,
  sectionsVi: vi.sections,
  titleRu: ru.title,
  excerptRu: ru.excerpt,
  sectionsRu: ru.sections,
});

export const moreBlogPosts = [
  article({
    slug: "quy-tac-phat-am-phu-am-vo-thanh-va-huu-thanh",
    category: "pronunciation",
    categoryLabel: "Phát âm & Chữ cái",
    categoryLabelRu: "Фонетика и алфавит",
    level: "A1–A2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-19",
    previewRu: "Город [горат], хлеб [хлеп], вокзал [вагзал].",
    vi: {
      title: "Quy luật vô thanh hóa & hữu thanh hóa phụ âm cuối từ",
      excerpt:
        "Tại sao «город» lại đọc thành /go-rat/ còn «вокзал» nghe như /vag-zal/? Hiểu quy tắc đồng hóa âm để nói chuẩn ngay.",
      sections: [
        {
          heading: "1. Phụ âm hữu thanh bị vô thanh hóa ở cuối từ",
          paragraphs: [
            "Trong tiếng Nga, 6 cặp phụ âm hữu thanh — vô thanh (б/п, в/ф, г/к, д/т, ж/ш, з/с) luôn đổi âm khi đứng ở cuối từ. Nếu một từ kết thúc bằng phụ âm hữu thanh, người Nga đọc nó thành âm vô thanh tương ứng.",
          ],
          examples: [
            ["город", "đọc là /gô-rơt/", "thành phố (д → т)"],
            ["хлеб", "đọc là /khlep/", "bánh mì (б → п)"],
            ["муж", "đọc là /mus/", "chồng (ж → ш)"],
            ["глаз", "đọc là /glas/", "mắt (з → с)"],
          ],
        },
        {
          heading: "2. Phụ âm đứng cạnh nhau kéo âm theo chữ đứng sau",
          paragraphs: [
            "Khi hai phụ âm đứng liền nhau, chữ thứ hai quyết định độ rung của chữ thứ nhất: chẳng hạn «вокзал» (к trước з hữu thanh) đọc thành /vag-zal/, còn «лодка» (д trước к vô thanh) đọc thành /lot-ka/.",
          ],
        },
      ],
    },
    ru: {
      title:
        "Оглушение и озвончение согласных: почему «город» звучит как [горат]",
      excerpt:
        "Разбираем закон ассимиляции парных согласных на конце слова и в стечениях — основу чистого русского произношения.",
      sections: [
        {
          heading: "1. Оглушение звонких согласных на конце слова",
          paragraphs: [
            "Шесть пар звонких и глухих согласных (б/п, в/ф, г/к, д/т, ж/ш, з/с) на конце слова теряют голос и звучат как глухие пары.",
          ],
          examples: [
            ["город", "произносится [горат]", "д → т на конце слова"],
            ["хлеб", "произносится [хлеп]", "б → п на конце слова"],
            ["муж", "произносится [муш]", "ж → ш на конце слова"],
            ["глаз", "произносится [глас]", "з → с на конце слова"],
          ],
        },
        {
          heading: "2. Влияние последующего согласного",
          paragraphs: [
            "При стечении парных согласных первый звук уподобляется второму: в слове «вокзал» слышится [вагзал], а в слове «лодка» — [лотка].",
          ],
        },
      ],
    },
  }),
  article({
    slug: "hien-tuong-ikanye-va-chuyen-am-e-ya",
    category: "pronunciation",
    categoryLabel: "Phát âm & Chữ cái",
    categoryLabelRu: "Фонетика и алфавит",
    level: "A2–B1",
    readTimeVi: "5 phút đọc",
    readTimeRu: "5 мин чтения",
    date: "2026-12-17",
    previewRu: "Часы [чисы], язык [изык], метро [митро].",
    vi: {
      title: "Иканье: Vì sao Е, Я không trọng âm lại đọc gần giống âm И?",
      excerpt:
        "Sau khi biết аканье cho chữ О/А, hãy nắm quy tắc giảm âm иканье cho Е, Я để nghe chính xác từng chữ trong câu nói nhanh.",
      sections: [
        {
          heading: "1. Sự biến âm của Е và Я khi mất trọng âm",
          paragraphs: [
            "Khi đứng trước hoặc sau trọng âm, các nguyên âm Е, Я (và Э sau phụ âm mềm) không giữ âm /ê/ hay /ya/ rõ ràng mà thu hẹp lại thành âm gần như /i/ ngắn.",
          ],
          examples: [
            ["метро", "đọc gần /mi-trô/", "tàu điện ngầm"],
            ["язык", "đọc gần /i-zưk/", "ngôn ngữ"],
            ["часы", "đọc gần /chi-sư/", "đồng hồ"],
            ["пятьдесят", "đọc gần /pi-di-syat/", "số 50"],
          ],
        },
      ],
    },
    ru: {
      title: "Иканье: почему безударные Е и Я звучат почти как И",
      excerpt:
        "Вслед за аканьем разбираем редукцию гласных после мягких согласных — ключ к естественному восприятию беглой речи.",
      sections: [
        {
          heading: "1. Как меняются гласные без ударения",
          paragraphs: [
            "После мягких согласных и шипящих безударные Е и Я сужаются и приближаются к краткому звуку [и].",
          ],
          examples: [
            ["метро", "звучит как [митро]", "первый слог безударный"],
            ["язык", "звучит как [изык]", "я в начале без ударения"],
            ["часы", "звучит как [чисы]", "после мягкого ч"],
          ],
        },
      ],
    },
  }),
  article({
    slug: "phan-biet-phu-am-cung-mem-sh-zh-ch-shch",
    category: "pronunciation",
    categoryLabel: "Phát âm & Chữ cái",
    categoryLabelRu: "Фонетика и алфавит",
    level: "A1–A2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-16",
    previewRu: "Жизнь, машина, чай, щука — viết И hay Ы?",
    vi: {
      title: "Nhóm âm xuýt Ж, Ш, Ц, Ч, Щ và quy tắc chính tả 7 chữ vàng",
      excerpt:
        "Tại sao nghe là /zhư/, /shư/ nhưng viết «жизнь» và «машина» luôn phải dùng chữ И chứ không bao giờ viết Ы?",
      sections: [
        {
          heading: "1. Luôn cứng: Ж, Ш, Ц — Luôn mềm: Ч, Щ, Й",
          paragraphs: [
            "Ba phụ âm Ж, Ш, Ц luôn phát âm cứng dù đứng trước nguyên âm mềm. Ngược lại Ч, Щ, Й lúc nào cũng phát âm mềm.",
          ],
          examples: [
            ["жизнь / жизнь", "viết И, đọc gần /zhư/", "cuộc sống"],
            ["машина", "viết ШИ, đọc /ma-shư-na/", "ô tô"],
            ["час / чудо", "viết ЧА, ЧУ (không viết ЧЯ, ЧЮ)", "giờ / phép màu"],
            ["площадь", "viết ЩА (không viết ЩЯ)", "quảng trường"],
          ],
        },
      ],
    },
    ru: {
      title: "Шипящие Ж, Ш, Ч, Щ и Ц: твёрдость, мягкость и главные орфограммы",
      excerpt:
        "Почему после Ж и Ш слышится [ы], но пишется И? Запоминаем непарные по твёрдости-мягкости согласные.",
      sections: [
        {
          heading: "1. Всегда твёрдые и всегда мягкие",
          paragraphs: [
            "Звуки [ж], [ш], [ц] в русском языке всегда твёрдые, а [ч’], [щ’], [й’] — всегда мягкие. С этим связаны базовые правила орфографии.",
          ],
          examples: [
            [
              "жизнь, машина",
              "пиши И после Ж, Ш",
              "произношение остаётся твёрдым",
            ],
            ["час, чудо", "ЧА-ЩА с А, ЧУ-ЩУ с У", "буквы я, ю не пишутся"],
            ["площадь, щука", "всегда мягкий [щ’]", "долгий мягкий шипящий"],
          ],
        },
      ],
    },
  }),
  article({
    slug: "ngu-dieu-tieng-nga-ik1-va-ik3",
    category: "pronunciation",
    categoryLabel: "Phát âm & Chữ cái",
    categoryLabelRu: "Фонетика и алфавит",
    level: "A2–B1",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-14",
    previewRu: "Это дом. (IK-1) vs Это дом? (IK-3)",
    vi: {
      title:
        "Ngữ điệu câu tiếng Nga (IK-1, IK-2, IK-3): Hỏi không cần từ để hỏi",
      excerpt:
        "Tiếng Nga thường không thêm trợ từ cuối câu để hỏi Có/Không — chỉ cần đẩy cao giọng đúng tâm điểm là đổi nghĩa cả câu.",
      sections: [
        {
          heading: "1. Ba mẫu ngữ điệu nền tảng nhất",
          paragraphs: [
            "IK-1 hạ giọng cuối câu trần thuật; IK-2 nhấn mạnh từ để hỏi (Кто? Где?); IK-3 nâng vút giọng ở từ trọng tâm để biến câu khẳng định thành câu hỏi Có/Không.",
          ],
          examples: [
            ["IK-1 (Hạ giọng)", "Это мой брат.", "Đây là anh trai tôi."],
            ["IK-2 (Từ hỏi)", "Где вы работаете?", "Bạn làm việc ở đâu?"],
            [
              "IK-3 (Lên giọng)",
              "Вы говорите по-русски?",
              "Bạn nói tiếng Nga chứ?",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Интонационные конструкции ИК-1, ИК-2 и ИК-3: как звучит вопрос без частиц",
      excerpt:
        "В русском языке порядок слов в утверждении и вопросе может совпадать — всё решает движение тона на ударном центре.",
      sections: [
        {
          heading: "1. Три базовые модели интонации",
          paragraphs: [
            "ИК-1 завершает спокойное сообщение; ИК-2 выделяет вопросительное слово; ИК-3 резко повышает тон на слове, которое проверяется вопросом.",
          ],
          examples: [
            ["ИК-1", "Это наш университет.", "спокойное падение тона"],
            [
              "ИК-2",
              "Когда открывается музей?",
              "акцент на вопросительном слове",
            ],
            [
              "ИК-3",
              "Вы уже купили билеты?",
              "резкий подъём на центре вопроса",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "meo-doc-nhanh-chu-viet-tay-cyrillic-cursive",
    category: "pronunciation",
    categoryLabel: "Phát âm & Chữ cái",
    categoryLabelRu: "Фонетика и алфавит",
    level: "A1–B1",
    readTimeVi: "5 phút đọc",
    readTimeRu: "5 мин чтения",
    date: "2026-12-11",
    previewRu: "т nhìn giống m, г giống r, д giống g — đừng nhầm!",
    vi: {
      title: "Chữ viết tay & chữ in nghiêng tiếng Nga: Tránh nhầm т, г, д, и",
      excerpt:
        "Rất nhiều bạn đọc thông thạo chữ in nhưng đứng hình khi gặp font chữ nghiêng trong sách hoặc chữ viết tay của thầy cô Nga.",
      sections: [
        {
          heading: "1. Những chữ biến hình khi in nghiêng / viết tay",
          paragraphs: [
            "Trong kiểu chữ nghiêng chuẩn Nga (курсив), các chữ thường đổi hình dáng sang nét nối mềm: chữ «т» giống chữ «m» Latin, «г» trông như «r», «д» như «g», còn «и» trông giống «u».",
          ],
          examples: [
            [
              "т (in nghiêng: m)",
              "привет / дом",
              "nhớ giữ thói quen nhìn nét nối",
            ],
            ["д (in nghiêng: g/∂)", "дом / сад", "đừng đọc nhầm thành chữ g"],
            ["и vs ш", "шиншилла", "đếm số móc nối khi chữ liền nhau"],
          ],
        },
      ],
    },
    ru: {
      title:
        "Русский курсив и рукописный шрифт: как легко узнавать т, д, г и и",
      excerpt:
        "Почему на вывесках и в курсивных заголовках привычные печатные буквы внезапно выглядят как латинские m, g и u?",
      sections: [
        {
          heading: "1. Главные несовпадения печати и курсива",
          paragraphs: [
            "В типографском курсиве и прописи строчные т, г, д, и, п меняют форму по сравнению с прямым набором.",
          ],
          examples: [
            ["т ↔ m (в курсиве)", "тетрадь, привет", "три ножки в строчной т"],
            ["г ↔ r / д ↔ g", "город, дорога", "плавные петли курсива"],
            ["п ↔ n", "погода, письмо", "учитывайте контекст слова"],
          ],
        },
      ],
    },
  }),
  article({
    slug: "phan-biet-giong-danh-tu-duc-cai-trung",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A1",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-21",
    previewRu: "Он (стол), она (книга), оно (окно) và ngoại lệ «папа, кофе».",
    vi: {
      title:
        "Giống của danh từ tiếng Nga (Он / Она / Оно) và các ngoại lệ hay gặp",
      excerpt:
        "Nhìn chữ cái cuối của danh từ để đoán chính xác 90% giống đực, giống cái, giống trung và cách nhớ nhanh nhóm kết thúc bằng Ь.",
      sections: [
        {
          heading: "1. Quy tắc nhìn đuôi chữ trong từ điển",
          paragraphs: [
            "Mỗi danh từ tiếng Nga mang một giống cố định, quyết định toàn bộ đuôi tính từ, đại từ sở hữu (мой/моя/моё) và động từ thì quá khứ đi kèm.",
          ],
          examples: [
            [
              "Giống đực (Он)",
              "phụ âm, -й, -ь (стол, музей, словарь)",
              "мой новый стол",
            ],
            [
              "Giống cái (Она)",
              "-а, -я, -ь (книга, семья, тетрадь)",
              "моя новая книга",
            ],
            [
              "Giống trung (Оно)",
              "-о, -е, -мя (окно, море, время)",
              "моё большое окно",
            ],
            [
              "Ngoại lệ cần nhớ",
              "папа, дедушка, дядя (Он); кофе (Он)",
              "мой любимый папа",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "Род существительных (он, она, оно) и популярные исключения",
      excerpt:
        "Как по последней букве слова сразу определить род и правильно выбрать местоимение мой, моя или моё.",
      sections: [
        {
          heading: "1. Базовые окончания трёх родов",
          paragraphs: [
            "Род существительного определяет форму прилагательных, притяжательных местоимений и глаголов прошедшего времени.",
          ],
          examples: [
            [
              "Мужской род (он)",
              "согласный, -й, часть слов на -ь",
              "мой старый друг, словарь",
            ],
            [
              "Женский род (она)",
              "-а, -я, слова на -ость/-ть",
              "моя интересная книга, тетрадь",
            ],
            ["Средний род (оно)", "-о, -е, -мя", "моё тёплое письмо, время"],
            [
              "Важные исключения",
              "папа, дядя, мужчина, кофе (м. р.)",
              "горячий чёрный кофе",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "so-nhieu-danh-tu-tieng-nga-va-quy-tac-7-chu",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A1–A2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-19",
    previewRu: "Книга → книги, город → города, друг → друзья.",
    vi: {
      title:
        "Số nhiều danh từ tiếng Nga: Đuôi -ы/-и, -а/-я và danh từ bất quy tắc",
      excerpt:
        "Không chỉ thêm -ы hay -и: nhiều từ quen thuộc như дом, город, глаз, брат lại đổi sang -а hoặc -ья khi ở số nhiều.",
      sections: [
        {
          heading:
            "1. Quy tắc chuẩn và quy tắc chính tả 7 chữ (г, к, х, ж, ш, ч, щ)",
          paragraphs: [
            "Sau 7 phụ âm г, к, х, ж, ш, ч, щ tuyệt đối viết И thay vì Ы (ví dụ: книга → книги, урок → уроки). Danh từ giống trung đổi -о thành -а, -е thành -я.",
          ],
          examples: [
            [
              "Chuẩn đực/cái",
              "стол → столы, лампа → лампы",
              "thêm -ы / đổi -а thành -ы",
            ],
            ["Sau 7 chữ vàng", "урок → уроки, врач → врачи", "luôn viết -и"],
            [
              "Giống trung",
              "письмо → письма, море → моря",
              "đổi -о/-е thành -а/-я",
            ],
            [
              "Bất quy tắc phổ biến",
              "дом → дома, брат → братья, человек → люди",
              "nhớ theo cặp",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "Множественное число существительных: правила и частые исключения",
      excerpt:
        "Когда пишется -и после к/г/ш, почему «город» становится «города», а «ребёнок» превращается в «дети».",
      sections: [
        {
          heading: "1. Основные модели образования",
          paragraphs: [
            "Для большинства слов мужского и женского рода используется -ы/-и (с учётом правила 7 букв), а для среднего рода — -а/-я.",
          ],
          examples: [
            ["Стандарт", "журнал → журналы, газета → газеты", "твёрдая основа"],
            [
              "После г, к, х, ж, ш, ч, щ",
              "книга → книги, ключ → ключи",
              "всегда -и",
            ],
            [
              "Ударное -а для м. р.",
              "дом → дома, глаз → глаза, паспорт → паспорта",
              "нужно запоминать",
            ],
            [
              "Особые формы",
              "брат → братья, человек → люди, ребёнок → дети",
              "супплетивные и редкие формы",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "chia-dong-tu-tieng-nga-nhom-1-va-nhom-2",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A1",
    readTimeVi: "7 phút đọc",
    readTimeRu: "7 мин чтения",
    date: "2026-12-17",
    previewRu: "Я читаю, ты говоришь, они любят.",
    vi: {
      title: "Chia động từ hiện tại Nhóm I (-е-) và Nhóm II (-и-)",
      excerpt:
        "Chỉ cần thuộc hai bộ đuôi chia theo 6 ngôi Я, Ты, Он/Она, Мы, Вы, Они là bạn đã nói được hầu hết câu giao tiếp hàng ngày.",
      sections: [
        {
          heading: "1. Nhóm I (làm việc, đọc) vs Nhóm II (nói, học, yêu)",
          paragraphs: [
            "Phần lớn động từ đuôi -ать/-ять thuộc Nhóm I (читаю, читаешь, читает, читаем, читаете, читают). Phần lớn động từ đuôi -ить thuộc Nhóm II (говорю, говоришь, говорит, говорим, говорите, говорят).",
          ],
          examples: [
            [
              "Nhóm I (работать)",
              "я работаю, ты работаешь, они работают",
              "nguyên âm nối -е-/-у-/-ю-",
            ],
            [
              "Nhóm II (говорить)",
              "я говорю, ты говоришь, они говорят",
              "nguyên âm nối -и-/-а-/-я-",
            ],
            [
              "Biến âm phụ âm (любить)",
              "я люблю, ты любишь (thêm л ở ngôi я)",
              "biến âm môi ở ngôi 1 số ít",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "I и II спряжение глаголов в настоящем времени без путаницы",
      excerpt:
        "Как быстро различать глаголы на -ать и -ить и помнить про чередование согласных в форме 1-го лица (я люблю, я пишу).",
      sections: [
        {
          heading: "1. Две системы личных окончаний",
          paragraphs: [
            "У глаголов I спряжения в окончаниях преобладает гласная Е (-ешь, -ет, -ем, -ете, -ут/-ют), у глаголов II спряжения — И (-ишь, -ит, -им, -ите, -ат/-ят).",
          ],
          examples: [
            [
              "I спряжение (читать)",
              "читаю, читаешь, читают",
              "большинство глаголов на -ать/-ять",
            ],
            [
              "II спряжение (смотреть)",
              "смотрю, смотришь, смотрят",
              "глаголы на -ить + 11 исключений",
            ],
            [
              "Чередование (любить, писать)",
              "люблю, пишу, готовлю",
              "проверьте форму «я» в словаре",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cach-2-tieng-nga-so-huu-phu-dinh-va-so-dem",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A1–A2",
    readTimeVi: "8 phút đọc",
    readTimeRu: "8 мин чтения",
    date: "2026-12-15",
    previewRu: "У меня нет времени. Два друга, пять минут.",
    vi: {
      title: "Cách 2 (Родительный падеж): Sở hữu, vắng mặt với «нет» và đếm số",
      excerpt:
        "Cách 2 xuất hiện ở khắp mọi nơi: từ nói «Tôi không có tiền» (У меня нет денег) cho đến ghép với số lượng 2, 3, 4 hay 5 trở lên.",
      sections: [
        {
          heading: "1. Bốn tình huống kinh điển của Cách 2",
          paragraphs: [
            "Hãy nhớ ngay 4 ngữ cảnh dùng Cách 2 nhiều nhất thay vì học máy móc toàn bộ danh sách giới từ cùng lúc.",
          ],
          examples: [
            [
              "Không có / Vắng (нет)",
              "У меня нет времени / билета.",
              "luôn dùng Cách 2 sau нет",
            ],
            [
              "Sở hữu «của ai»",
              "книга друга, центр города",
              "danh từ thứ hai chia Cách 2",
            ],
            [
              "Số lượng 2–4 vs 5+",
              "два стола (số ít) vs пять столов (số nhiều)",
              "cực kỳ hay kiểm tra ở A2",
            ],
            [
              "Giới từ chỉ nguồn/nơi",
              "из Москвы, без сахара, около дома",
              "из, от, с, без, для, у, около",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Родительный падеж: отрицание с «нет», принадлежность и числительные",
      excerpt:
        "Четыре главные функции самого частотного косвенного падежа — от «у меня нет времени» до выбора между «два билета» и «пять билетов».",
      sections: [
        {
          heading: "1. Основные значения и конструкции",
          paragraphs: [
            "Родительный падеж отвечает на вопросы Кого? Чего? Откуда? и встречается практически в каждом бытовом диалоге.",
          ],
          examples: [
            [
              "Отсутствие (нет)",
              "У меня нет свободного времени.",
              "после «нет» всегда род. падеж",
            ],
            [
              "Принадлежность",
              "улица города, телефон подруги",
              "показывает владельца или часть",
            ],
            [
              "Счёт",
              "три урока (ед. ч.) vs шесть уроков (мн. ч.)",
              "граница 2–4 и 5–20",
            ],
            [
              "Частые предлоги",
              "из России, без молока, до метро",
              "без, для, до, из, у, от, после",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cach-6-gioi-tu-o-dau-v-va-na",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A1–A2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-13",
    previewRu: "В городе, на работе, в аэропорту — khi nào dùng В hay НА?",
    vi: {
      title:
        "Cách 6 (Предложный): Phân biệt В và НА cùng các đuôi đặc biệt -у / -ии",
      excerpt:
        "Không gian kín đi với В, bề mặt hay sự kiện đi với НА — nhưng tại sao lại nói «на почте», «в лесу» và «в России»?",
      sections: [
        {
          heading: "1. Nguyên tắc chọn В / НА và trường hợp đặc biệt",
          paragraphs: [
            "Đa số danh từ thêm đuôi -е ở Cách 6 (в доме, на столе). Tuy nhiên từ đuôi -ия/-ий/-ие đổi thành -ии (в России, в общежитии), còn một số từ 1 âm tiết lấy đuôi -у có trọng âm (в лесу, в аэропорту, на берегу).",
          ],
          examples: [
            [
              "Không gian / Tòa nhà (В)",
              "в комнате, в магазине, в Москве",
              "bên trong vật thể/địa danh",
            ],
            [
              "Bề mặt / Sự kiện (НА)",
              "на столе, на концерте, на уроке",
              "bề mặt hoặc hoạt động",
            ],
            [
              "Đuôi -ии",
              "в Германии, в музее, в здании",
              "lưu ý музей → в музее",
            ],
            [
              "Ngoại lệ hay gặp với НА",
              "на работе, на почте, на вокзале, на кухне",
              "học thuộc theo cụm cố định",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "Предложный падеж: выбор между В и НА, окончания -е, -ии и -у",
      excerpt:
        "Почему мы говорим «в университете», но «на работе» и «в аэропорту»? Упорядочиваем предлоги места и особые окончания.",
      sections: [
        {
          heading: "1. Логика предлогов В и НА и три типа окончаний",
          paragraphs: [
            "В стандартной форме используется -е, для слов на -ий/-ия/-ие — окончание -ии, а в узком кругу слов с локальным значением звучит ударное -у.",
          ],
          examples: [
            [
              "Стандарт на -е",
              "в городе, на столе, о книге",
              "базовое окончание",
            ],
            [
              "Слова на -ий/-ия/-ие",
              "в России, в аудитории, в здании",
              "двойное -ии",
            ],
            [
              "Локативное -у",
              "в саду, в лесу, в аэропорту, на полу",
              "всегда под ударением",
            ],
            [
              "Устойчивые пары с НА",
              "на почте, на вокзале, на уроке, на родине",
              "не зависит от помещения",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "dong-tu-chuyen-dong-khong-tien-to-idti-khodit-yekhat-yezdit",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A2–B1",
    readTimeVi: "8 phút đọc",
    readTimeRu: "8 мин чтения",
    date: "2026-12-10",
    previewRu: "Сейчас я иду в офис. Каждый день я хожу на работу.",
    vi: {
      title: "Động từ chuyển động tiếng Nga: Идти vs Ходить, Ехать vs Ездить",
      excerpt:
        "Bí quyết tách bạch 2 yếu tố: đi bộ hay đi xe, và chuyển động một chiều ngay lúc này hay lặp lại nhiều chiều.",
      sections: [
        {
          heading: "1. Một chiều ngay lúc nói vs Nhiều chiều / Thói quen",
          paragraphs: [
            "Идти (đi bộ) và Ехать (đi bằng phương tiện) dùng khi đang đi về một hướng cụ thể. Ходить và Ездить dùng cho thói quen lặp lại, đi khứ hồi («hôm qua tôi có tới đó và đã về»).",
          ],
          examples: [
            [
              "Đang đi bộ 1 hướng",
              "Смотри, Анна идёт в парк.",
              "Идти: ngay bây giờ, 1 chiều",
            ],
            [
              "Đi bộ lặp lại / khứ hồi",
              "По утрам я хожу пешком.",
              "Ходить: thói quen / hai chiều",
            ],
            [
              "Đang đi xe 1 hướng",
              "Мы сейчас едем на вокзал.",
              "Ехать: phương tiện, 1 chiều",
            ],
            [
              "Đi xe lặp lại / du lịch",
              "Летом они ездят на море.",
              "Ездить: thói quen / nhiều lần",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "Глаголы движения без приставок: идти / ходить и ехать / ездить",
      excerpt:
        "Понимаем два главных критерия выбора: способ передвижения (пешком или на транспорте) и однонаправленность или регулярность действия.",
      sections: [
        {
          heading: "1. Однонаправленные и разнонаправленные пары",
          paragraphs: [
            "Идти и ехать обозначают движение в одну сторону в конкретный момент; ходить и ездить — регулярные поездки, движение туда-обратно или в разных направлениях.",
          ],
          examples: [
            [
              "Сейчас в одну сторону",
              "Я иду на встречу с коллегой.",
              "конкретный маршрут сейчас",
            ],
            [
              "Регулярно / туда и обратно",
              "Вчера я ходил в поликлинику.",
              "сходил и уже вернулся",
            ],
            [
              "Транспорт, один вектор",
              "Поезд едет в Санкт-Петербург.",
              "движение в заданную точку",
            ],
            [
              "Транспорт, повтор / опыт",
              "Каждый год мы ездим к бабушке.",
              "повторяющиеся поездки",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "hoa-hop-tinh-tu-theo-giong-so-va-cach",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A1–A2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-08",
    previewRu: "Новый дом, новая квартира, новое окно, новые друзья.",
    vi: {
      title:
        "Tính từ tiếng Nga: Quy tắc hòa hợp giống, số và mẹo nhớ đuôi 6 cách",
      excerpt:
        "Tính từ luôn soi gương danh từ đi sau nó. Nắm bộ đuôi -ый/-ая/-ое/-ые và hai biến thể mềm -ий/-яя/-ее/-ие.",
      sections: [
        {
          heading: "1. Bảng hòa hợp nhanh ở Cách 1",
          paragraphs: [
            "Tính từ trả lời câu hỏi Какой? (đực), Какая? (cái), Какое? (trung), Какие? (số nhiều). Lưu ý nhóm kết thúc mềm như «синий» (xanh dương) dùng -яя / -ее thay vì -ая / -ое.",
          ],
          examples: [
            [
              "Gốc cứng",
              "хороший, новая, новое, новые",
              "sau г/к/х/ж/ш luôn dùng -ий, -ие",
            ],
            [
              "Gốc mềm (синий)",
              "синий, синяя, синее, синие",
              "hòa hợp mềm toàn phần",
            ],
            [
              "Chia theo Cách 6",
              "в новом доме, в большой комнате",
              "-ом/-ем (đực/trung), -ой/-ей (cái)",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "Согласование прилагательных: род, число и опора при склонении",
      excerpt:
        "Твёрдая и мягкая основа прилагательных, влияние правил 7 и 5 букв и удобная схема падежных окончаний.",
      sections: [
        {
          heading: "1. От вопроса к окончанию",
          paragraphs: [
            "Прилагательное всегда согласуется с существительным в роде, числе и падеже, принимая твёрдые (-ый/-ая/-ое/-ые) или мягкие (-ий/-яя/-ее/-ие) окончания.",
          ],
          examples: [
            [
              "Твёрдый тип",
              "интересный фильм, интересная идея",
              "стандартный набор",
            ],
            [
              "После г, к, х, ж, ш",
              "русский язык, тихий вечер",
              "пишется -ий, но ж. р. -ая",
            ],
            [
              "Мягкий тип",
              "летний день, летняя ночь, летнее утро",
              "основа на мягкий н",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cach-4-doi-tuong-truc-tiep-va-su-khac-biet-huu-sinh-vo-sinh",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A2–B1",
    readTimeVi: "7 phút đọc",
    readTimeRu: "7 мин чтения",
    date: "2026-12-07",
    previewRu: "Я вижу стол (vô sinh) vs Я вижу друга (hữu sinh).",
    vi: {
      title:
        "Cách 4 (Винительный): Hữu sinh vs Vô sinh và hướng chuyển động «куда»",
      excerpt:
        "Tại sao nói «Я люблю суп» không đổi đuôi nhưng «Я люблю брата» lại phải thêm -а? Câu trả lời nằm ở khái niệm sinh vật sống.",
      sections: [
        {
          heading: "1. Danh từ giống đực chia làm hai nhóm rõ rệt",
          paragraphs: [
            "Với giống đực vô sinh (đồ vật, khái niệm), Cách 4 giữ nguyên như Cách 1. Với giống đực hữu sinh (người, động vật), Cách 4 mượn đuôi -а/-я của Cách 2. Giống cái luôn đổi -а → -у, -я → -ю.",
          ],
          examples: [
            ["Đực vô sinh", "Я читаю журнал.", "giữ nguyên như Cách 1"],
            ["Đực hữu sinh", "Я встречаю студента.", "thêm -а/-я giống Cách 2"],
            ["Giống cái", "Я покупаю газету / машину.", "đổi -а → -у, -я → -ю"],
            [
              "Hướng đi (куда?)",
              "Мы идём в театр / на выставку.",
              "đi kèm в / на chỉ đích đến",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "Винительный падеж: одушевлённость и направление движения (куда?)",
      excerpt:
        "Разбираем главное отличие винительного падежа — совпадение с именительным для предметов и с родительным для людей и животных.",
      sections: [
        {
          heading: "1. Живые существа против предметов",
          paragraphs: [
            "Существительные женского рода на -а/-я меняют окончание на -у/-ю независимо от одушевлённости, а у мужского рода выбор зависит от того, живой ли объект.",
          ],
          examples: [
            [
              "Неодушевлённый м. р.",
              "Я купил новый билет.",
              "форма совпадает с Им. п.",
            ],
            [
              "Одушевлённый м. р.",
              "Я хорошо знаю этого врача.",
              "форма совпадает с Род. п.",
            ],
            ["Женский род", "Он читает длинную статью.", "всегда -у / -ю"],
            [
              "Направление (куда?)",
              "Завтра мы летим в Казань.",
              "в / на + Вин. п.",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cach-5-cong-cu-nghe-nghiep-va-gioi-tu-cung-voi",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A2–B1",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-06",
    previewRu: "Писать карандашом, чай с лимоном, работать инженером.",
    vi: {
      title:
        "Cách 5 (Творительный): Công cụ, món ăn kèm «с» và nói về nghề nghiệp",
      excerpt:
        "Mỗi khi gọi trà với chanh, giới thiệu nghề nghiệp tương lai hay nói viết bằng bút gì, bạn đều đang dùng Cách 5.",
      sections: [
        {
          heading: "1. Ba ứng dụng phổ biến của Cách 5",
          paragraphs: [
            "Đuôi chuẩn Cách 5 là -ом/-ем (đực/trung) và -ой/-ей (cái). Dùng không giới từ cho công cụ/nghề nghiệp, hoặc đi với giới từ «с» (cùng với).",
          ],
          examples: [
            ["Công cụ (không с)", "Я пишу синей ручкой.", "viết bằng bút xanh"],
            [
              "Cùng với / Món kèm (có с)",
              "Кофе с молоком, гулять с другом.",
              "đồ ăn kèm hoặc đi cùng ai",
            ],
            [
              "Nghề nghiệp (быть / стать)",
              "Он хочет стать архитектором.",
              "trở thành kiến trúc sư",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Творительный падеж: инструмент, «с» в значении совместности и профессия",
      excerpt:
        "Как отличить «писать ручкой» без предлога от «кофе с молоком» и правильно сказать «работать врачом».",
      sections: [
        {
          heading: "1. Три ключевые ситуации Творительного падежа",
          paragraphs: [
            "Основные окончания единственного числа — -ом/-ем (м. и ср. род) и -ой/-ей (ж. род; слова на -ь имеют -ью).",
          ],
          examples: [
            [
              "Инструмент (без предлога)",
              "Мы пишем новой ручкой.",
              "кем / чем выполняется действие",
            ],
            [
              "Совместность (предлог С)",
              "Я иду в кино со старым другом.",
              "рядом или вместе с кем-то",
            ],
            [
              "Профессия и статус",
              "Моя сестра работает переводчиком.",
              "после глаголов работать, быть, стать",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cach-3-nguoi-nhan-tuoi-tac-va-trang-thai-cam-xuc",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "A2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-04",
    previewRu: "Мне двадцать лет. Ей нравится музыка. Мне холодно.",
    vi: {
      title:
        "Cách 3 (Дательный): Nói tuổi, sở thích «нравиться» và cảm giác cá nhân",
      excerpt:
        "Người Nga không nói «Tôi 20 tuổi» hay «Tôi lạnh» theo chủ ngữ Cách 1 — họ dùng Cách 3 «Đối với tôi là 20 tuổi / lạnh».",
      sections: [
        {
          heading: "1. Cấu trúc không ngôi và động từ нравится",
          paragraphs: [
            "Để nói tuổi tác, cảm giác (nóng, lạnh, vui, khó), hay sự thích thú (нравиться), người trải nghiệm đứng ở Cách 3: мне, тебе, ему, ей, нам, вам, им.",
          ],
          examples: [
            ["Nói tuổi", "Антону двадцать два года.", "tên người chia Cách 3"],
            [
              "Cảm xúc / Thời tiết",
              "Сегодня мне очень жарко.",
              "trạng từ đứng sau đại từ Cách 3",
            ],
            [
              "Thích cái gì (нравиться)",
              "Нам нравится русский чай.",
              "vật được thích là chủ ngữ!",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Дательный падеж: возраст, глагол «нравиться» и состояния человека",
      excerpt:
        "Почему в русском языке мы говорим «мне холодно» и «ей двадцать лет»? Осваиваем конструкцию лица-получателя.",
      sections: [
        {
          heading: "1. Четыре частые модели с Дательным падежом",
          paragraphs: [
            "Дательный падеж обозначает не только адресата письма или подарка, но и человека, который испытывает состояние, интерес или необходимость.",
          ],
          examples: [
            ["Возраст", "Моему брату восемнадцать лет.", "кому? — Дат. п."],
            [
              "Нравиться",
              "Мне очень нравятся эти стихи.",
              "глагол согласуется с предметом",
            ],
            [
              "Состояние и оценка",
              "Ему трудно говорить по телефону.",
              "холодно, тепло, интересно, надо",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cac-tien-to-dong-tu-chuyen-dong-po-pri-u-vy",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "B1–B2",
    readTimeVi: "8 phút đọc",
    readTimeRu: "8 мин чтения",
    date: "2026-12-03",
    previewRu:
      "Прийти (đến nơi) · Уйти (rời đi) · Зайти (ghé qua) · Выйти (bước ra).",
    vi: {
      title:
        "Tiền tố động từ chuyển động (при-, у-, вы-, в-, за-, пере-): Nhìn hình hiểu nghĩa",
      excerpt:
        "Chỉ cần gắn một tiền tố ngắn vào «идти / ходить», bạn diễn tả được chính xác từng hướng bước chân: đến nơi, rời khỏi hay ghé tạt qua.",
      sections: [
        {
          heading: "1. 6 tiền tố không thể thiếu từ trình độ B1",
          paragraphs: [
            "Mỗi tiền tố như một mũi tên chỉ hướng không gian. Lưu ý: động từ chuyển động 1 chiều + tiền tố tạo thành cặp hoàn thành (СВ), còn động từ nhiều chiều + tiền tố tạo thành chưa hoàn thành (НСВ).",
          ],
          examples: [
            [
              "при- (đến đích)",
              "прийти / приехать",
              "Chúng tôi đã đến nhà ga đúng giờ.",
            ],
            [
              "у- (rời đi hẳn)",
              "уйти / уехать",
              "Anh ấy vừa rời văn phòng xong.",
            ],
            [
              "в- / вы- (vào / ra)",
              "войти в комнату / выйти из метро",
              "bước vào trong / bước ra ngoài",
            ],
            [
              "за- (ghé qua / rẽ vào)",
              "зайти в аптеку по дороге",
              "tiện đường ghé qua hiệu thuốc",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Приставки глаголов движения (при-, у-, в-, вы-, за-, пере-): визуальная логика",
      excerpt:
        "Как короткая приставка меняет вектор движения и автоматически превращает пары идти/ходить в видовые пары прийти/приходить.",
      sections: [
        {
          heading: "1. Шесть базовых пространственных векторов",
          paragraphs: [
            "Присоединяя приставку к глаголу однонаправленного движения, мы получаем совершенный вид (прийти), а к разнонаправленному — несовершенный (приходить).",
          ],
          examples: [
            [
              "при- (прибытие)",
              "прийти вовремя, приехать в город",
              "достижение цели",
            ],
            [
              "у- (удаление)",
              "уйти домой, уехать в командировку",
              "убытие из места",
            ],
            [
              "в- / вы- (внутрь / наружу)",
              "войти в зал, выйти из автобуса",
              "граница помещения",
            ],
            [
              "за- (по пути)",
              "зайти в магазин после работы",
              "короткий визит по дороге",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cau-hanh-trinh-dieu-kien-voi-tiểu-tu-by",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    categoryLabelRu: "Базовая грамматика",
    level: "B1–B2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-02",
    previewRu: "Если бы у меня было время, я бы поехал в Суздаль.",
    vi: {
      title: "Thức giả định với «бы» (Nếu như… thì đã…) và lời khuyên lịch sự",
      excerpt:
        "Không cần học chia đuôi mới: thức giả định tiếng Nga chỉ ghép thì quá khứ với tiểu từ «бы» để nói điều ước, giả thuyết hoặc đề nghị nhẹ nhàng.",
      sections: [
        {
          heading: "1. Công thức quá khứ + бы",
          paragraphs: [
            "Cả mệnh đề điều kiện («если бы») lẫn mệnh đề kết quả («… бы») đều dùng động từ chia thì quá khứ + «бы», bất kể bạn đang nói về hiện tại hay tương lai.",
          ],
          examples: [
            [
              "Giả định trái thực tế",
              "Если бы я знал это раньше, я бы не спешил.",
              "Giá mà biết sớm hơn thì tôi đã không vội.",
            ],
            [
              "Lời khuyên mềm mỏng",
              "Вы бы отдохнули немного.",
              "Anh/chị nên nghỉ ngơi một chút đi.",
            ],
            [
              "Mong muốn lịch sự",
              "Я бы хотел заказать столик.",
              "Tôi muốn đặt một bàn ạ.",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Сослагательное наклонение с частицей «бы»: мечты, условия и вежливые просьбы",
      excerpt:
        "Почему форма прошедшего времени + «бы» выражает нереальное условие, мягкий совет и вежливое желание в настоящем.",
      sections: [
        {
          heading: "1. Простая формула для всех времён",
          paragraphs: [
            "В обеих частях условного предложения с «если бы» используется прошедшее время глагола. Частица «бы» не привязана жёстко к одному месту и обычно ставится после союза или глагола.",
          ],
          examples: [
            [
              "Нереальное условие",
              "Если бы завтра была хорошая погода, мы бы поехали за город.",
              "гипотетическая ситуация",
            ],
            [
              "Мягкий совет",
              "Тебе бы лучше позвонить ему сейчас.",
              "деликатная рекомендация",
            ],
            [
              "Вежливое желание",
              "Я бы с удовольствием выпил чашку чая.",
              "смягчение просьбы",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "giao-tiep-o-nha-hang-va-quan-ca-phe-nga",
    category: "conversation",
    categoryLabel: "Giao tiếp thực tế",
    categoryLabelRu: "Живое общение",
    level: "A1–A2",
    readTimeVi: "5 phút đọc",
    readTimeRu: "5 мин чтения",
    date: "2026-12-18",
    previewRu: "Принесите, пожалуйста, меню. Счёт, пожалуйста!",
    vi: {
      title: "Đi quán cà phê và nhà hàng ở Nga: Từ đặt bàn đến thanh toán",
      excerpt:
        "Trọn bộ mẫu câu gọi đồ uống, hỏi món ăn chay/dị ứng và xin hóa đơn tự nhiên như người bản xứ.",
      sections: [
        {
          heading: "1. Hội thoại gọn nhẹ tại bàn",
          paragraphs: [
            "Tại Nga, bạn thường dùng «Будьте добры…» hoặc «Можно, пожалуйста…» để gọi món rất lịch sự mà không bị cứng nhắc.",
          ],
          examples: [
            [
              "У вас есть свободный столик?",
              "Quán còn bàn trống không?",
              "hỏi khi mới bước vào",
            ],
            [
              "Принесите, пожалуйста, меню.",
              "Làm ơn cho tôi xem thực đơn.",
              "gọi thực đơn",
            ],
            [
              "Без сахара и без льда, пожалуйста.",
              "Không đường và không đá ạ.",
              "lưu ý riêng khi gọi nước",
            ],
            [
              "Можно оплатить картой? Счёт, пожалуйста.",
              "Tôi trả bằng thẻ được chứ? Cho xin hóa đơn.",
              "thanh toán",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "В кафе и ресторане: от брони столика до оплаты счёта",
      excerpt:
        "Естественные реплики для заказа блюд, уточнения ингредиентов и оплаты картой или наличными.",
      sections: [
        {
          heading: "1. Полезные фразы для комфортного заказа",
          paragraphs: [
            "Вежливые конструкции «Будьте добры…» и «Можно, пожалуйста…» звучат живо и уместно в любом заведении.",
          ],
          examples: [
            [
              "У вас есть свободный столик на двоих?",
              "бронь и посадка",
              "при входе в зал",
            ],
            [
              "Что вы порекомендуете из горячего?",
              "просьба о совете",
              "помогает выбрать блюдо",
            ],
            [
              "Принесите, пожалуйста, американо без сахара.",
              "уточнение заказа",
              "с / без + Род. п.",
            ],
            [
              "Рассчитайте нас, пожалуйста. Картой можно?",
              "просьба о счёте",
              "конец визита",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "mua-sam-va-di-cho-hoi-gia-mac-ca-chon-size",
    category: "conversation",
    categoryLabel: "Giao tiếp thực tế",
    categoryLabelRu: "Живое общение",
    level: "A1–A2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-16",
    previewRu: "Можно примерить? У вас есть размер поменьше?",
    vi: {
      title: "Đi mua sắm & thử đồ: Hỏi giá, chọn cỡ và đổi màu",
      excerpt:
        "Những cụm từ ngắn giúp bạn tự tin bước vào hiệu sách, siêu thị hay cửa hàng quần áo tại Moscow và Saint Petersburg.",
      sections: [
        {
          heading: "1. Các mẫu câu ở quầy đồ và quầy thu ngân",
          paragraphs: [
            "Nhân viên thu ngân ở Nga thường hỏi rất nhanh: «Пакет нужен?» (Bạn có cần túi không?). Nghe quen vài cụm khóa dưới đây bạn sẽ bắt nhịp ngay.",
          ],
          examples: [
            ["Сколько это стоит?", "Cái này giá bao nhiêu?", "hỏi giá"],
            [
              "Где у вас примерочная?",
              "Phòng thử đồ ở đâu ạ?",
              "tìm phòng thử",
            ],
            [
              "Есть размер побольше / поменьше?",
              "Có cỡ lớn hơn / nhỏ hơn không?",
              "đổi kích cỡ",
            ],
            [
              "Пакет не нужен, спасибо.",
              "Tôi không cần túi ạ, cảm ơn.",
              "trả lời ở quầy thu ngân",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "В магазине и на кассе: размер, примерка и быстрые ответы кассиру",
      excerpt:
        "От вопроса «Где примерочная?» до частых реплик на кассе вроде «Пакет нужен?» и «Чек заберёте?».",
      sections: [
        {
          heading: "1. Главные фразы покупателя",
          paragraphs: [
            "Даже базового набора реплик достаточно, чтобы легко выбрать товар, попросить другой размер и оплатить покупку.",
          ],
          examples: [
            [
              "Подскажите, сколько стоит эта куртка?",
              "уточнение цены",
              "в зале магазина",
            ],
            [
              "Можно примерить? Где примерочная?",
              "примерка одежды",
              "стандартный диалог",
            ],
            [
              "Есть ли другой цвет или размер поменьше?",
              "замена размера",
              "используйте сравнительную степень",
            ],
            [
              "Нет, пакет не нужен. Картой, пожалуйста.",
              "ответ на кассе",
              "самый частый обмен репликами",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "hoi-duong-va-di-tau-dien-ngam-metro-o-nga",
    category: "conversation",
    categoryLabel: "Giao tiếp thực tế",
    categoryLabelRu: "Живое общение",
    level: "A1–A2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-14",
    previewRu: "Осторожно, двери закрываются! Следующая станция — Арбатская.",
    vi: {
      title:
        "Đi tàu điện ngầm Metro & hỏi đường: Những thông báo quen thuộc trên loa",
      excerpt:
        "Hiểu ngay câu thông báo huyền thoại «Осторожно, двери закрываются!» và cách hỏi chuyến chuyển tuyến (пересадка) ở Metro.",
      sections: [
        {
          heading: "1. Ngôn ngữ trong ga tàu điện ngầm",
          paragraphs: [
            "Hệ thống Metro ở Nga rất lớn và nhiều tuyến giao nhau. Nắm vững vài danh từ «станция» (ga), «переход» (lối chuyển tuyến), «выход в город» (lối ra phố) sẽ giúp bạn di chuyển tự tin.",
          ],
          examples: [
            [
              "Осторожно, двери закрываются!",
              "Cẩn thận, cửa đang đóng!",
              "nghe trước mỗi chặng tàu chạy",
            ],
            [
              "Как доехать до площади Революции?",
              "Đi thế nào để tới Quảng trường Cách mạng?",
              "hỏi lộ trình xe/tàu",
            ],
            [
              "Где здесь переход на красную ветку?",
              "Lối chuyển sang tuyến Đỏ ở đâu?",
              "hỏi đường chuyển tuyến",
            ],
            [
              "Вы выходите на следующей?",
              "Bạn có xuống ở ga tới không?",
              "hỏi lịch sự khi đứng đông người",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "В метро и транспорте: объявления на станциях и вопросы о пересадке",
      excerpt:
        "Разбираем ключевые слова маршрута — станция, ветка, пересадка, выход в город — и вежливый вопрос перед выходом из вагона.",
      sections: [
        {
          heading: "1. Словарь и фразы для поездок по городу",
          paragraphs: [
            "В крупном городе полезно понимать звуковые объявления в транспорте и уметь быстро уточнить нужную линию.",
          ],
          examples: [
            [
              "Осторожно, двери закрываются! Следующая станция…",
              "объявление в вагоне",
              "звучит на каждой остановке",
            ],
            [
              "Подскажите, где переход на кольцевую линию?",
              "поиск пересадки",
              "на переходе между ветками",
            ],
            [
              "Сколько остановок до вокзала?",
              "расчёт времени",
              "понятный вопрос пассажирам",
            ],
            [
              "Простите, вы выходите на следующей?",
              "вежливый проход",
              "чтобы заранее встать у дверей",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "khi-di-kham-benh-va-mua-thuoc-o-nga",
    category: "conversation",
    categoryLabel: "Giao tiếp thực tế",
    categoryLabelRu: "Живое общение",
    level: "A2–B1",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-11",
    previewRu: "У меня болит голова. Есть что-нибудь от простуды?",
    vi: {
      title:
        "Khám bệnh & hiệu thuốc: Diễn đạt triệu chứng rõ ràng bằng tiếng Nga",
      excerpt:
        "Cấu trúc cực dễ nhớ «У меня болит…» (số ít) và «болят…» (số nhiều) khi cần nói mình bị đau đầu, ho hay mua thuốc cảm.",
      sections: [
        {
          heading: "1. Nói chỗ đau và triệu chứng phổ biến",
          paragraphs: [
            "Động từ «болеть» chia ở ngôi 3 theo bộ phận cơ thể: một chỗ dùng «болит» (голова, горло, зуб), hai bên hoặc số nhiều dùng «болят» (глаза, ноги, уши).",
          ],
          examples: [
            [
              "У меня болит голова / горло.",
              "Tôi bị đau đầu / đau họng.",
              "bộ phận số ít → болит",
            ],
            [
              "У меня высокая температура.",
              "Tôi bị sốt cao.",
              "đo nhiệt độ cơ thể",
            ],
            [
              "Дайте, пожалуйста, что-нибудь от кашля.",
              "Cho tôi thuốc gì trị ho với.",
              "dùng giới từ от + Cách 2",
            ],
            [
              "Сколько раз в день принимать?",
              "Uống ngày mấy lần ạ?",
              "hỏi hướng dẫn dùng thuốc",
            ],
          ],
        },
      ],
    },
    ru: {
      title: "У врача и в аптеке: как описать симптомы и уточнить дозировку",
      excerpt:
        "Запоминаем модель «у меня болит / болят», названия частых симптомов и вопросы фармацевту про схему приёма лекарства.",
      sections: [
        {
          heading: "1. Основные конструкции самочувствия",
          paragraphs: [
            "Слово «болит» согласуется с частью тела: одна (голова, спина) — единственное число, две (глаза, уши) — множественное «болят».",
          ],
          examples: [
            [
              "У меня болит горло и насморк.",
              "описание простуды",
              "единственное число",
            ],
            [
              "У меня сильно болят глаза от экрана.",
              "парный орган",
              "множественное число",
            ],
            [
              "Посоветуйте, пожалуйста, средство от кашля.",
              "просьба в аптеке",
              "предлог от + Род. п.",
            ],
            [
              "Принимать до еды или после?",
              "инструкция по применению",
              "важный вопрос",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "giao-tiep-qua-dien-thoai-va-tin-nhan-tieng-nga",
    category: "conversation",
    categoryLabel: "Giao tiếp thực tế",
    categoryLabelRu: "Живое общение",
    level: "A2–B1",
    readTimeVi: "5 phút đọc",
    readTimeRu: "5 мин чтения",
    date: "2026-12-08",
    previewRu: "Алло, слушаю! Плохо слышно, перезвоню через минуту.",
    vi: {
      title:
        "Nghe điện thoại và nhắn tin công việc: Lịch sự, ngắn gọn, tự nhiên",
      excerpt:
        "Người Nga nhấc máy thường nói gì thay cho Hello? Và cách xin lỗi khi mạng kém, hẹn gọi lại hoặc chốt lịch họp qua tin nhắn.",
      sections: [
        {
          heading: "1. Mở đầu, xử lý sự cố đường truyền và chào kết",
          paragraphs: [
            "Khi nhấc điện thoại cá nhân, người Nga hay nói «Алло» hoặc «Слушаю вас». Trong email hoặc tin nhắn công việc, câu kết chuẩn mực là «Хорошего дня!» hoặc «На связи!».",
          ],
          examples: [
            ["Алло! Да, слушаю вас.", "Alo, vâng tôi nghe đây.", "nhấc máy"],
            [
              "Извините, вас плохо слышно.",
              "Xin lỗi, nghe tiếng bạn hơi nhỏ/rè.",
              "khi sóng yếu",
            ],
            [
              "Перезвоню вам через десять минут.",
              "Tôi sẽ gọi lại cho bạn sau 10 phút.",
              "hẹn gọi lại",
            ],
            [
              "Доброе утро! Удобно сегодня созвониться?",
              "Chào buổi sáng! Hôm nay gọi trao đổi tiện không?",
              "nhắn tin lịch họp",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Телефон и мессенджеры: как начать разговор, переспросить и вежливо попрощаться",
      excerpt:
        "Естественные телефонные формулы — от «Слушаю вас» до «Вас плохо слышно» и «Будем на связи!» в рабочих чатах.",
      sections: [
        {
          heading: "1. Телефонный этикет и переписка",
          paragraphs: [
            "На звонке важно чётко представиться и не стесняться попросить говорить громче или повторить, если связь прерывается.",
          ],
          examples: [
            [
              "Алло, добрый день! Меня зовут Дмитрий.",
              "приветствие по телефону",
              "чёткое представление",
            ],
            [
              "Извините, связь прерывается. Повторите, пожалуйста.",
              "проблема со связью",
              "вежливая пауза",
            ],
            [
              "Давайте созвонимся завтра в удобное время.",
              "договорённость о звонке",
              "деловой чат",
            ],
            [
              "Спасибо за ответ, хорошего дня!",
              "завершение переписки",
              "универсальное прощание",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "van-hoa-chao-hoi-chuc-mung-va-loi-cam-on-tieng-nga",
    category: "conversation",
    categoryLabel: "Giao tiếp thực tế",
    categoryLabelRu: "Живое общение",
    level: "A1–B1",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-05",
    previewRu: "С днём рождения! Приятного аппетита! Будьте здоровы!",
    vi: {
      title: "Văn hóa chúc mừng và phản xạ ứng xử trong đời sống Nga",
      excerpt:
        "Gặp người hắt xì, vào bàn ăn, chúc mừng sinh nhật hay tạm biệt người đi xa — mỗi tình huống người Nga có một câu cửa miệng riêng.",
      sections: [
        {
          heading: "1. Những câu chúc chuẩn tình huống (Cách 5 với «С»)",
          paragraphs: [
            "Lời chúc mừng lễ hội, sinh nhật trong tiếng Nga luôn bắt đầu bằng «С + Cách 5»: С днём рождения! С Новым годом! Không cần thêm từ «chúc mừng» dài dòng đằng trước vẫn rất tự nhiên.",
          ],
          examples: [
            [
              "С днём рождения!",
              "Chúc mừng sinh nhật!",
              "dùng cho mọi lứa tuổi",
            ],
            [
              "Приятного аппетита!",
              "Chúc ngon miệng!",
              "đáp lại: Спасибо, взаимно!",
            ],
            ["Будьте здоровы!", "Chúc mạnh khỏe!", "khi ai đó hắt xì hơi"],
            [
              "Счастливого пути!",
              "Thượng lộ bình an!",
              "tiễn ai đó đi chuyến xa",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Культура поздравлений и бытовых реакций: что говорят в разных ситуациях",
      excerpt:
        "Почему поздравления начинаются с «С…» (Творительный падеж) и что принято отвечать на «Приятного аппетита!».",
      sections: [
        {
          heading: "1. Краткие формулы этикета",
          paragraphs: [
            "Знание устойчивых бытовых пожеланий сразу делает общение тёплым и естественным.",
          ],
          examples: [
            [
              "С днём рождения! / С праздником!",
              "поздравления с датой",
              "предлог С + Творительный п.",
            ],
            [
              "Приятного аппетита! — Спасибо, взаимно!",
              "перед едой",
              "традиционный обмен репликами",
            ],
            [
              "Будьте здоровы! (Будь здоров!)",
              "если кто-то чихнул",
              "доброжелательная реакция",
            ],
            [
              "С лёгким паром!",
              "после бани или душа",
              "известное культурное выражение",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "dat-phong-khach-san-va-lam-thu-tuc-san-bay",
    category: "conversation",
    categoryLabel: "Giao tiếp thực tế",
    categoryLabelRu: "Живое общение",
    level: "A2–B1",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-01",
    previewRu: "У меня бронь на имя… Где стойка регистрации?",
    vi: {
      title: "Check-in sân bay và nhận phòng khách sạn tại Nga",
      excerpt:
        "Từ xuất trình hộ chiếu ở quầy làm thủ tục chuyến bay đến hỏi mật khẩu Wi-Fi và giờ trả phòng ở quầy lễ tân.",
      sections: [
        {
          heading: "1. Mẫu câu nhanh tại sân bay và khách sạn",
          paragraphs: [
            "Chuẩn bị sẵn mã đặt chỗ («бронь») và vài câu hỏi về thời gian ăn sáng («завтрак включён?») hoặc giữ hành lý («камера хранения»).",
          ],
          examples: [
            [
              "У меня забронирован номер на три ночи.",
              "Tôi có đặt phòng trước 3 đêm.",
              "khi nhận phòng",
            ],
            [
              "Во сколько завтрак и выезд?",
              "Mấy giờ ăn sáng và trả phòng ạ?",
              "hỏi thông tin khách sạn",
            ],
            [
              "Где стойка регистрации на рейс…?",
              "Quầy làm thủ tục cho chuyến bay… ở đâu?",
              "tại sảnh sân bay",
            ],
            [
              "Место у окна, пожалуйста.",
              "Cho tôi ghế cạnh cửa sổ nhé.",
              "khi chọn chỗ ngồi",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Аэропорт и отель: регистрация на рейс, бронь и вопросы на ресепшен",
      excerpt:
        "Самые нужные фразы путешественника: от «место у окна» до уточнения времени завтрака и выезда (check-out).",
      sections: [
        {
          heading: "1. Мини-разговорник для поездки",
          paragraphs: [
            "Слова «бронь», «рейс», «посадочный талон» и «пароль от Wi-Fi» встречаются в каждой поездке.",
          ],
          examples: [
            ["У меня бронь на фамилию…", "на стойке отеля", "при заселении"],
            [
              "Завтрак включён в стоимость номера?",
              "уточнение условий",
              "стандартный вопрос",
            ],
            [
              "Где выдача багажа и стойка регистрации?",
              "в аэропорту",
              "ориентация в терминале",
            ],
            [
              "Можно ли оставить чемодан в камере хранения?",
              "после выезда",
              "удобно перед вечерним рейсом",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "ky-thuat-shadowing-luyen-nghe-noi-tieng-nga",
    category: "roadmap",
    categoryLabel: "Lộ trình & Phương pháp",
    categoryLabelRu: "План и методика",
    level: "A2–B2",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-17",
    previewRu:
      "Nghe một đoạn 30 giây, nhại lại theo nhịp và ghi âm tự so sánh.",
    vi: {
      title:
        "Kỹ thuật Shadowing (nói đuổi): Sửa phát âm & ngữ điệu tiếng Nga trong 15 phút/ngày",
      excerpt:
        "Đừng đợi thuộc hết ngữ pháp mới dám mở miệng. Cách dùng chính phần Nghe & Luyện nói ghi âm trên Russo để luyện phản xạ miệng.",
      sections: [
        {
          heading: "1. Quy trình 3 vòng luyện Shadowing hiệu quả",
          paragraphs: [
            "Bước 1: Nghe ở tốc độ 0.75× và đọc thầm theo ngữ điệu. Bước 2: Mở tốc độ 1× rồi nói đuổi theo sau giọng đọc nửa giây, cố bắt chước chỗ lên xuống giọng và trọng âm. Bước 3: Ghi âm lại bằng micro và nghe đối chiếu.",
          ],
          examples: [
            [
              "Vòng 1 (0.75×)",
              "Nghe kỹ âm giảm аканье và chỗ ngắt hơi",
              "1–2 lần",
            ],
            [
              "Vòng 2 (1.0×)",
              "Nói to đuổi theo băng, không ngắt quãng",
              "2–3 lần",
            ],
            [
              "Vòng 3 (Ghi âm)",
              "Tự nói trả lời mà không nhìn văn bản",
              "kiểm tra trôi chảy",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Техника шэдоуинга (теневого повтора): ставим ритм и интонацию за 15 минут в день",
      excerpt:
        "Как сочетать встроенный аудиоплеер со скоростью 0.75× и диктофон в тренажёре Russo, чтобы речь стала живой и уверенной.",
      sections: [
        {
          heading: "1. Трёхшаговый цикл тренировки",
          paragraphs: [
            "Шэдоуинг тренирует речевой аппарат параллельно со слухом: вы не переводите слова в голове, а сразу копируете русскую мелодику.",
          ],
          examples: [
            [
              "Шаг 1 (0.75×)",
              "Слушайте и отмечайте ударные слоги",
              "1–2 прослушивания",
            ],
            [
              "Шаг 2 (1.0×)",
              "Повторяйте вслух с отставанием на полсекунды",
              "2–3 повтора",
            ],
            [
              "Шаг 3 (Запись)",
              "Запишите собственный ответ без опоры на текст",
              "самопроверка",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cach-hoc-tu-vung-theo-cum-collocations-va-lap-lai-ngat-quang",
    category: "roadmap",
    categoryLabel: "Lộ trình & Phương pháp",
    categoryLabelRu: "План и методика",
    level: "A1–C1",
    readTimeVi: "6 phút đọc",
    readTimeRu: "6 мин чтения",
    date: "2026-12-13",
    previewRu: "Đừng học «решение» đơn lẻ — hãy học «принять решение».",
    vi: {
      title:
        "Học từ vựng theo cụm (Collocations) thay vì nhồi danh sách từ đơn rời rạc",
      excerpt:
        "Nếu học từng từ đơn, khi ghép câu rất dễ dịch từng chữ theo tiếng Việt. Hãy lưu luôn cả giới từ và động từ hay đi cùng danh từ đó.",
      sections: [
        {
          heading: "1. Công thức sổ tay 3 cột cho tiếng Nga",
          paragraphs: [
            "Khi gặp một danh từ mới, hãy ghi kèm 1 động từ hoặc tính từ thường đi cùng và cách (падеж) đi sau nó. Nhờ vậy mỗi lần nhớ từ là nhớ luôn ngữ pháp.",
          ],
          examples: [
            [
              "интересоваться + Cách 5",
              "интересоваться русской музыкой",
              "quan tâm đến âm nhạc Nga",
            ],
            [
              "зависеть от + Cách 2",
              "Это зависит от погоды.",
              "phụ thuộc vào thời tiết",
            ],
            [
              "принимать участие в + Cách 6",
              "участвовать в проекте",
              "tham gia dự án",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Изучение лексики связками: почему «принять решение» работает лучше одиночных слов",
      excerpt:
        "Запоминание слова сразу с глаголом, предлогом и падежом избавляет от калькирования и ускоряет переход к свободной речи.",
      sections: [
        {
          heading: "1. Формат словаря: слово + управление + пример",
          paragraphs: [
            "Вместо длинных списков отдельных слов фиксируйте готовые сочетания с указанием нужного падежа.",
          ],
          examples: [
            [
              "интересоваться + Тв. п.",
              "интересоваться историей и культурой",
              "сразу с падежом",
            ],
            [
              "зависеть от + Род. п.",
              "Результат зависит от регулярности.",
              "предложное управление",
            ],
            [
              "принимать решение",
              "принять важное решение",
              "устойчивый глагольный оборот",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "vuot-qua-rao-can-tam-ly-so-sai-bien-cach-khi-noi",
    category: "roadmap",
    categoryLabel: "Lộ trình & Phương pháp",
    categoryLabelRu: "План и методика",
    level: "A2–B2",
    readTimeVi: "5 phút đọc",
    readTimeRu: "5 мин чтения",
    date: "2026-12-08",
    previewRu: "Người nghe vẫn hiểu 95% ý bạn ngay cả khi trượt một đuôi cách.",
    vi: {
      title: "Vượt qua nỗi sợ sai đuôi biến cách khi giao tiếp tiếng Nga",
      excerpt:
        "Chính vì cầu toàn sợ nói nhầm Cách 2 hay Cách 5 mà nhiều bạn học 2 năm vẫn ngại mở lời. Thực tế giao tiếp diễn ra thế nào?",
      sections: [
        {
          heading: "1. Ưu tiên trọng âm rõ ràng và động từ đúng nghĩa",
          paragraphs: [
            "Người bản xứ hiểu rất nhanh khi bạn phát âm đúng trọng âm và dùng đúng từ khóa chính, ngay cả nếu một vài đuôi tính từ chưa thật chuẩn. Hãy giữ nhịp nói, dùng chế độ Luyện tập có giải thích để sửa dần từng lỗi thật sự.",
          ],
          examples: [
            [
              "Ưu tiên số 1",
              "Đặt đúng trọng âm của từ khóa",
              "quyết định độ dễ hiểu",
            ],
            [
              "Ưu tiên số 2",
              "Nắm chắc Cách 1, 4, 6 trước tiên",
              "chiếm phần lớn câu cơ bản",
            ],
            [
              "Cách sửa bền nhất",
              "Mỗi buổi tối xem lại 5 câu sai ở Lịch sử",
              "tạo phản xạ dần",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Как перестать бояться ошибок в падежах и начать говорить свободно",
      excerpt:
        "Перфекционизм часто тормозит разговорную практику сильнее, чем нехватка слов. На чём действительно держится понимание в живом диалоге?",
      sections: [
        {
          heading: "1. Смысловые опоры важнее идеальных окончаний",
          paragraphs: [
            "Собеседник легко поймёт вашу мысль, если сохранены верное ударение и точный глагол, даже при случайной неточности в окончании прилагательного.",
          ],
          examples: [
            ["Ударение в корне", "за́мок vs замо́к", "основа разборчивой речи"],
            [
              "Ядро падежей",
              "Им., Вин. и Предл. падежи",
              "покрывают большинство базовых фраз",
            ],
            [
              "Работа над ошибками",
              "разбор 5 сложных пунктов из Истории",
              "спокойный рост точности",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "phan-biet-nhung-cap-tu-tieng-nga-de-nham-lan",
    category: "roadmap",
    categoryLabel: "Lộ trình & Phương pháp",
    categoryLabelRu: "План и методика",
    level: "B1–C1",
    readTimeVi: "7 phút đọc",
    readTimeRu: "7 мин чтения",
    date: "2026-12-03",
    previewRu: "Учить vs Учиться · Одевать vs Надевать · Жизнь vs Жить.",
    vi: {
      title:
        "7 cặp từ tiếng Nga giống nhau như đúc nhưng khác hoàn toàn cách dùng",
      excerpt:
        "Учить ai đó hay учиться ở đâu? Надевать chiếc áo lên người hay одевать em bé? Phân biệt gọn một lần để khỏi mất điểm bài viết.",
      sections: [
        {
          heading: "1. Bảng đối chiếu nhanh những cặp dễ trượt nhất",
          paragraphs: [
            "Nhiều cặp động từ chỉ khác nhau hậu tố -ся hoặc tiền tố, nhưng đi sau chúng lại là hai cách (падеж) hoàn toàn khác nhau.",
          ],
          examples: [
            [
              "учить + Cách 4 vs учиться + Cách 3/6",
              "учить слова / учиться в вузе",
              "học thuộc cái gì vs theo học ở đâu",
            ],
            [
              "надевать vs одевать",
              "надеть пальто / одеть ребёнка",
              "mặc đồ lên người vs mặc giúp ai",
            ],
            [
              "спрашивать vs просить",
              "спросить адрес / попросить помощи",
              "hỏi thông tin vs nhờ giúp đỡ",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Ловушки лексики: учить / учиться, надевать / одевать и другие близкие пары",
      excerpt:
        "Разбираем 3 самые частые пары слов, которые различаются возвратным суффиксом -ся или приставкой и требуют разных падежей.",
      sections: [
        {
          heading: "1. Короткая шпаргалка с управлением",
          paragraphs: [
            "Проверьте глагольное управление — оно сразу подскажет, какое именно слово нужно в предложении.",
          ],
          examples: [
            [
              "учить (что?) vs учиться (где? чему?)",
              "учить правило / учиться русскому языку",
              "прямой объект против процесса учёбы",
            ],
            [
              "надеть (что?) vs одеть (кого?)",
              "надеть шапку / одеть малыша",
              "вещь на себя vs человека",
            ],
            [
              "спросить (информацию) vs попросить (о действии)",
              "спросить дорогу / попросить совета",
              "вопрос vs просьба",
            ],
          ],
        },
      ],
    },
  }),
  article({
    slug: "cac-thanh-ngu-va-tuc-ngu-nga-hay-dung-trong-giao-tiep",
    category: "roadmap",
    categoryLabel: "Lộ trình & Phương pháp",
    categoryLabelRu: "План и методика",
    level: "B2–C2",
    readTimeVi: "7 phút đọc",
    readTimeRu: "7 мин чтения",
    date: "2026-11-30",
    previewRu:
      "Лучше поздно, чем никогда. Без труда не выловишь и рыбку из пруда.",
    vi: {
      title:
        "8 thành ngữ & tục ngữ tiếng Nga phổ biến: Đọc hiểu văn hóa và tăng điểm diễn đạt C1",
      excerpt:
        "Từ lời động viên kinh điển đến cách khen người tinh tế — hiểu nghĩa bóng của những câu nói người Nga hay trích trong phim và báo chí.",
      sections: [
        {
          heading: "1. Những câu tục ngữ dễ áp dụng vào bài viết B2–C1",
          paragraphs: [
            "Dùng đúng một câu thành ngữ ngắn ở đoạn kết bài luận sẽ giúp văn phong tự nhiên và ghi điểm cao về độ phong phú ngôn ngữ.",
          ],
          examples: [
            [
              "Терпение и труд всё перетрут.",
              "Có công mài sắt, có ngày nên kim.",
              "động viên sự kiên trì",
            ],
            [
              "Век живи — век учись.",
              "Học, học nữa, học mãi (sống đến già học đến già).",
              "tinh thần tự học",
            ],
            [
              "Не имей сто рублей, а имей сто друзей.",
              "Đừng chỉ giữ trăm rúp, hãy có trăm người bạn tốt.",
              "giá trị tình bạn",
            ],
            [
              "Всё хорошо, что хорошо кончается.",
              "Mọi việc kết thúc tốt đẹp đều đáng mừng.",
              "kết thúc có hậu",
            ],
          ],
        },
      ],
    },
    ru: {
      title:
        "Крылатые выражения и пословицы: как украсить письменную и устную речь на B2–C1",
      excerpt:
        "Подборка живых русских пословиц, которые часто звучат в фильмах, статьях и повседневных разговорах.",
      sections: [
        {
          heading: "1. Выразительные фразы для эссе и диалога",
          paragraphs: [
            "Уместная пословица в выводе эссе делает речь образной и показывает свободное владение культурным контекстом.",
          ],
          examples: [
            [
              "Терпение и труд всё перетрут.",
              "настойчивость ведёт к результату",
              "о регулярной практике",
            ],
            [
              "Век живи — век учись.",
              "учёба продолжается всю жизнь",
              "подходит к теме образования",
            ],
            [
              "Не имей сто рублей, а имей сто друзей.",
              "дружба важнее денег",
              "в разговоре о людях",
            ],
            [
              "Делу время, потехе час.",
              "сначала работа, потом отдых",
              "о дисциплине и балансе",
            ],
          ],
        },
      ],
    },
  }),
];
