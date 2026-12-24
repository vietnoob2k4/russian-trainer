/**
 * What each CEFR level means for a learner of Russian. Every text is a
 * [Vietnamese, Russian] pair. Word counts follow the usual TORFL (ТРКИ)
 * lexical minimums and are rounded.
 */
export const cefrDetails = {
  A1: {
    exam: ["ТЭУ (sơ cấp)", "ТЭУ (элементарный)"],
    words: ["khoảng 780 từ", "около 780 слов"],
    summary: [
      "Bạn làm quen với hệ chữ Cyrillic và xử lý được những tình huống đơn giản nhất khi người nghe nói chậm và sẵn lòng giúp đỡ.",
      "Вы осваиваете кириллицу и справляетесь с самыми простыми ситуациями, если собеседник говорит медленно и готов помочь.",
    ],
    canDo: [
      [
        "Đọc và viết 33 chữ cái, đọc được biển hiệu, thực đơn",
        "Читать и писать все 33 буквы, понимать вывески и меню",
      ],
      [
        "Chào hỏi, giới thiệu tên, quê quán, nghề nghiệp, gia đình",
        "Здороваться, рассказать об имени, родине, профессии, семье",
      ],
      [
        "Hỏi giá, hỏi giờ, hỏi đường bằng câu ngắn",
        "Спросить цену, время и дорогу короткими фразами",
      ],
    ],
    grammar: [
      [
        "Giống của danh từ và số nhiều",
        "Род существительных и множественное число",
      ],
      [
        "Thì hiện tại, hai nhóm chia động từ",
        "Настоящее время, два спряжения глаголов",
      ],
      [
        "Cách 6 chỉ nơi chốn, cách 4 chỉ đối tượng",
        "Предложный падеж места, винительный падеж объекта",
      ],
    ],
    tip: [
      "Học từ mới luôn kèm trọng âm và đọc thành tiếng 10–15 phút mỗi ngày.",
      "Учите слова сразу с ударением и читайте вслух 10–15 минут в день.",
    ],
    example: [
      "Меня зовут Лан, я живу в Ханое.",
      "Tôi tên là Lan, tôi sống ở Hà Nội.",
    ],
  },
  A2: {
    exam: ["ТБУ (cơ sở)", "ТБУ (базовый)"],
    words: ["khoảng 1.300 từ", "около 1300 слов"],
    summary: [
      "Bạn trao đổi được về những việc quen thuộc hằng ngày và kể đơn giản về quá khứ hoặc kế hoạch của mình.",
      "Вы общаетесь на привычные бытовые темы и просто рассказываете о прошлом и о своих планах.",
    ],
    canDo: [
      [
        "Mua sắm, gọi món, đặt vé, hẹn gặp",
        "Делать покупки, заказывать еду и билеты, договариваться о встрече",
      ],
      [
        "Kể về ngày hôm qua và kế hoạch cuối tuần",
        "Рассказать о вчерашнем дне и планах на выходные",
      ],
      [
        "Hiểu ý chính của tin nhắn, thông báo ngắn",
        "Понимать суть коротких сообщений и объявлений",
      ],
    ],
    grammar: [
      ["Đủ 6 cách ở số ít", "Все шесть падежей в единственном числе"],
      [
        "Thì quá khứ và tương lai, bước đầu về thể động từ",
        "Прошедшее и будущее время, начало темы вида глагола",
      ],
      [
        "Động từ chuyển động: идти – ходить, ехать – ездить",
        "Глаголы движения: идти – ходить, ехать – ездить",
      ],
    ],
    tip: [
      "Học mỗi cách qua một câu mẫu quen thuộc thay vì chỉ thuộc bảng đuôi từ.",
      "Запоминайте каждый падеж через знакомую фразу, а не только по таблице окончаний.",
    ],
    example: [
      "Вчера я ходил в магазин с другом.",
      "Hôm qua tôi đã đi cửa hàng với bạn.",
    ],
  },
  B1: {
    exam: ["ТРКИ-1", "ТРКИ-1"],
    words: ["khoảng 2.300 từ", "около 2300 слов"],
    summary: [
      "Bạn tự xoay xở được trong hầu hết tình huống đời thường và nối các ý thành một câu chuyện có đầu có cuối.",
      "Вы самостоятельно справляетесь с большинством повседневных ситуаций и строите связный рассказ.",
    ],
    canDo: [
      [
        "Kể lại sự việc, nêu ý kiến kèm lý do",
        "Пересказать событие, высказать мнение и обосновать его",
      ],
      [
        "Đọc hiểu bài báo ngắn về chủ đề quen thuộc",
        "Понимать небольшие статьи на знакомые темы",
      ],
      ["Viết thư, email cá nhân mạch lạc", "Написать связное личное письмо"],
    ],
    grammar: [
      [
        "Chọn thể hoàn thành và chưa hoàn thành theo ngữ cảnh",
        "Выбор совершенного и несовершенного вида по контексту",
      ],
      [
        "Các cách ở số nhiều, mệnh đề với который",
        "Падежи множественного числа, придаточные со словом «который»",
      ],
      [
        "Động từ chuyển động có tiền tố: прийти, уехать",
        "Глаголы движения с приставками: прийти, уехать",
      ],
    ],
    tip: [
      "Mỗi tuần đọc một bài báo ngắn rồi kể lại bằng lời của bạn, có ghi âm để tự sửa.",
      "Раз в неделю читайте короткую статью и пересказывайте её своими словами под запись.",
    ],
    example: [
      "Я думаю, что этот фильм интереснее, чем книга, которую я прочитал.",
      "Tôi nghĩ bộ phim này thú vị hơn cuốn sách tôi đã đọc.",
    ],
  },
  B2: {
    exam: ["ТРКИ-2", "ТРКИ-2"],
    words: ["khoảng 10.000 từ", "около 10 000 слов"],
    summary: [
      "Bạn trò chuyện khá tự nhiên với người bản xứ, tranh luận được về các chủ đề xã hội và công việc.",
      "Вы довольно свободно говорите с носителями языка и обсуждаете общественные и рабочие темы.",
    ],
    canDo: [
      [
        "Bảo vệ quan điểm, nêu ưu và nhược điểm",
        "Отстаивать точку зрения, называть плюсы и минусы",
      ],
      [
        "Theo dõi tin tức, phim và bài giảng có chủ đề quen",
        "Понимать новости, фильмы и лекции на знакомые темы",
      ],
      [
        "Viết bài luận và thư công việc rõ ràng",
        "Писать понятные эссе и деловые письма",
      ],
    ],
    grammar: [
      ["Tính động từ và trạng động từ", "Причастия и деепричастия"],
      [
        "Sắc thái của thể động từ trong mệnh lệnh và phủ định",
        "Оттенки вида в повелительном наклонении и при отрицании",
      ],
      [
        "Câu bị động, câu điều kiện với бы",
        "Пассивные конструкции, условные предложения с «бы»",
      ],
    ],
    tip: [
      "Nghe podcast hoặc tin tức hằng ngày và ghi lại cả cụm từ, không chỉ từ đơn.",
      "Каждый день слушайте подкасты или новости и выписывайте целые словосочетания.",
    ],
    example: [
      "Если бы у меня было больше времени, я бы изучил этот вопрос глубже.",
      "Nếu có nhiều thời gian hơn, tôi đã tìm hiểu vấn đề này sâu hơn.",
    ],
  },
  C1: {
    exam: ["ТРКИ-3", "ТРКИ-3"],
    words: ["khoảng 12.000 từ", "около 12 000 слов"],
    summary: [
      "Bạn dùng tiếng Nga linh hoạt trong học thuật và công việc, hiểu được hàm ý và chọn đúng văn phong.",
      "Вы гибко используете русский в учёбе и работе, понимаете подтекст и выбираете нужный стиль.",
    ],
    canDo: [
      [
        "Thuyết trình và lập luận mạch lạc về đề tài phức tạp",
        "Выступать и последовательно рассуждать на сложные темы",
      ],
      [
        "Đọc văn bản dài, bài nghiên cứu, văn học hiện đại",
        "Читать длинные тексты, научные статьи, современную прозу",
      ],
      [
        "Hiểu thành ngữ, câu nói ẩn ý và hài hước",
        "Понимать идиомы, намёки и юмор",
      ],
    ],
    grammar: [
      [
        "Phân biệt văn phong khoa học, hành chính, báo chí, khẩu ngữ",
        "Различение научного, делового, публицистического и разговорного стилей",
      ],
      [
        "Câu phức nhiều tầng và từ nối lập luận",
        "Многокомпонентные сложные предложения и средства связи",
      ],
      [
        "Trật tự từ để nhấn mạnh ý",
        "Порядок слов как средство выделения смысла",
      ],
    ],
    tip: [
      "Viết tóm tắt bài đọc học thuật và nhờ người bản xứ góp ý về văn phong.",
      "Пишите аннотации к научным текстам и просите носителей языка оценить стиль.",
    ],
    example: [
      "Следует отметить, что данная проблема требует комплексного подхода.",
      "Cần lưu ý rằng vấn đề này đòi hỏi một cách tiếp cận toàn diện.",
    ],
  },
  C2: {
    exam: ["ТРКИ-4", "ТРКИ-4"],
    words: ["khoảng 20.000 từ", "около 20 000 слов"],
    summary: [
      "Bạn hiểu gần như mọi thứ nghe và đọc được, diễn đạt chính xác, tự nhiên cả những sắc thái rất nhỏ.",
      "Вы понимаете практически всё услышанное и прочитанное и точно передаёте тончайшие оттенки смысла.",
    ],
    canDo: [
      [
        "Đọc văn học cổ điển và cảm nhận phong cách tác giả",
        "Читать классику и чувствовать стиль автора",
      ],
      [
        "Tổng hợp nhiều nguồn thành bài viết chặt chẽ",
        "Обобщать разные источники в цельном тексте",
      ],
      [
        "Biên tập, dịch thuật hoặc giảng dạy bằng tiếng Nga",
        "Редактировать, переводить или преподавать на русском",
      ],
    ],
    grammar: [
      [
        "Từ cổ, phương ngữ và cách chơi chữ",
        "Архаизмы, диалектизмы и игра слов",
      ],
      [
        "Biến thể ngữ pháp theo văn phong",
        "Стилистические варианты грамматических форм",
      ],
      [
        "Ngữ điệu và tiểu từ để thể hiện thái độ",
        "Интонация и частицы для выражения отношения",
      ],
    ],
    tip: [
      "Đọc đa dạng thể loại, tập viết theo nhiều giọng văn và trao đổi thường xuyên với người bản xứ.",
      "Читайте тексты разных жанров, пробуйте писать в разных стилях и постоянно общайтесь с носителями языка.",
    ],
    example: [
      "Не так страшен чёрт, как его малюют.",
      "Mọi chuyện không đáng sợ như người ta vẫn nói. (tục ngữ)",
    ],
  },
};
