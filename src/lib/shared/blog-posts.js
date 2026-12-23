export const blogCategories = [
  { id: "all", label: "Tất cả" },
  { id: "pronunciation", label: "Phát âm & Chữ cái" },
  { id: "grammar", label: "Ngữ pháp cốt lõi" },
  { id: "conversation", label: "Giao tiếp thực tế" },
  { id: "roadmap", label: "Lộ trình & Phương pháp" },
];

export const blogPosts = [
  {
    slug: "bang-chu-cai-cyrillic-trong-20-phut",
    category: "pronunciation",
    categoryLabel: "Phát âm & Chữ cái",
    level: "A1",
    readTime: "6 phút đọc",
    date: "2026-12-20",
    featured: true,
    title:
      "Bảng chữ cái Cyrillic trong 20 phút: 6 chữ “đánh lừa thị giác” và quy tắc trọng âm",
    excerpt:
      "Đừng học vẹt cả 33 chữ cái cùng lúc. Hãy chia bảng chữ cái tiếng Nga thành 3 nhóm nhận diện nhanh và nắm ngay hiện tượng аканье để đọc chuẩn từ buổi đầu.",
    previewRu: "Привет! Москва, метро, ресторан, кофе.",
    sections: [
      {
        heading: "1. Chia 33 chữ cái thành 3 nhóm dễ nhớ",
        paragraphs: [
          "Phần lớn người mới học tiếng Nga bị choáng vì nhìn thấy chữ cái lạ. Thực tế, khoảng một phần ba bảng chữ cái Cyrillic giống hệt chữ Latin cả về mặt chữ lẫn âm đọc: А, К, М, О, Т, Е.",
          "Nhóm thứ hai là 6 chữ nhìn quen nhưng phát âm hoàn toàn khác — đây là chỗ hay nhầm nhất khi mới đọc biển hiệu ở Nga:",
        ],
        examples: [
          ["В / в", "Đọc là /v/ (giống chữ V), không phải B", "вода (nước)"],
          ["Н / н", "Đọc là /n/ (giống chữ N), không phải H", "ночь (đêm)"],
          ["Р / р", "Đọc là /r/ rung lưỡi, không phải P", "работа (công việc)"],
          [
            "С / с",
            "Đọc là /s/ (giống chữ S), không phải C/K",
            "спасибо (cảm ơn)",
          ],
          [
            "У / у",
            "Đọc là /u/ (giống chữ U), không phải Y",
            "утро (buổi sáng)",
          ],
          ["Х / х", "Đọc là /kh/ (khờ nhẹ), không phải X", "хорошо (tốt)"],
        ],
      },
      {
        heading: "2. Tại sao «хорошо» lại đọc gần như «kha-ra-shô»?",
        paragraphs: [
          "Trong tiếng Nga, nguyên âm О chỉ đọc tròn là /ô/ khi nó mang trọng âm (ударение). Khi đứng trước trọng âm, О bị giảm âm và đọc mở gần như /a/ — hiện tượng này gọi là аканье.",
          "Ví dụ từ «молоко» (sữa) có trọng âm rơi vào âm tiết cuối: ma-la-KÔ. Nắm quy tắc này ngay từ tuần đầu sẽ giúp bạn nghe người bản xứ tự nhiên hơn rất nhiều.",
        ],
      },
    ],
  },
  {
    slug: "hieu-ban-chat-6-cach-trong-tieng-nga",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    level: "A1–A2",
    readTime: "8 phút đọc",
    date: "2026-12-18",
    featured: false,
    title:
      "6 cách (Падежи) trong tiếng Nga: Hiểu vai trò thay vì học vẹt bảng đuôi",
    excerpt:
      "Danh từ tiếng Nga đổi đuôi để báo cho người nghe biết nó đang làm chủ ngữ, đối tượng bị tác động, nơi chốn hay công cụ thực hiện hành động.",
    previewRu: "Я живу в Москве. Я люблю русский язык.",
    sections: [
      {
        heading: "1. Vì sao tiếng Nga cần biến cách?",
        paragraphs: [
          "Trong tiếng Việt hoặc tiếng Anh, vị trí từ trong câu quyết định nghĩa. Tiếng Nga linh hoạt hơn về trật tự từ nhờ biến đổi phần đuôi của danh từ, tính từ và đại từ.",
          "Thay vì nhớ một ma trận đuôi khô khan ngay lập tức, hãy gắn mỗi cách với một câu hỏi đơn giản:",
        ],
        examples: [
          [
            "Cách 1 (Именительный)",
            "Ai? Cái gì? — Chủ ngữ gốc trong từ điển",
            "Москва — столица.",
          ],
          [
            "Cách 2 (Родительный)",
            "Của ai? Không có gì? Từ đâu?",
            "У меня нет времени.",
          ],
          ["Cách 3 (Дательный)", "Cho ai? Hướng tới ai?", "Я звоню другу."],
          [
            "Cách 4 (Винительный)",
            "Tác động lên ai / cái gì? Đi đâu?",
            "Я читаю книгу.",
          ],
          [
            "Cách 5 (Творительный)",
            "Bằng cái gì? Cùng với ai?",
            "Я пишу ручкой. Кофе с молоком.",
          ],
          [
            "Cách 6 (Предложный)",
            "Ở đâu? Nói về ai / cái gì?",
            "Мы живём в Москве.",
          ],
        ],
      },
      {
        heading: "2. Mẹo ghi nhớ nhanh khi luyện tập",
        paragraphs: [
          "Hãy học từng cách đi kèm 2–3 giới từ quen thuộc: chẳng hạn Cách 6 luôn đi cùng giới từ (в, на, о), Cách 2 hay đi với (у, из, без, нет). Sau khi đọc xong, bạn có thể vào Cổng người học để làm bộ câu hỏi Danh từ & biến cách.",
        ],
      },
    ],
  },
  {
    slug: "phan-biet-the-dong-tu-nsv-va-sv",
    category: "grammar",
    categoryLabel: "Ngữ pháp cốt lõi",
    level: "A2–B1",
    readTime: "7 phút đọc",
    date: "2026-12-15",
    featured: false,
    title:
      "Thể động từ НСВ và СВ: Bí quyết chọn đúng giữa «читать» và «прочитать»",
    excerpt:
      "Một trong những điểm đặc trưng nhất của tiếng Nga là cặp động từ chưa hoàn thành và hoàn thành. Hiểu rõ 3 tình huống điển hình để dùng chính xác.",
    previewRu: "Я долго читал книгу и наконец прочитал её.",
    sections: [
      {
        heading: "1. Quá trình lặp lại (НСВ) vs Kết quả trọn vẹn (СВ)",
        paragraphs: [
          "Động từ thể chưa hoàn thành (НСВ) nhấn mạnh hành động đang diễn ra, kéo dài hoặc lặp đi lặp lại như thói quen. Ngược lại, thể hoàn thành (СВ) nhấn mạnh hành động đã đạt kết quả cụ thể hoặc xảy ra một lần dứt điểm.",
          "Lưu ý quan trọng: động từ thể hoàn thành (СВ) KHÔNG có thì hiện tại — khi chia theo ngôi, nó mang nghĩa tương lai!",
        ],
        examples: [
          [
            "Thói quen / Quá trình",
            "Каждый вечер я читаю новости.",
            "Mỗi tối tôi đọc tin tức (НСВ).",
          ],
          [
            "Hoàn tất có kết quả",
            "Вчера я прочитал эту статью.",
            "Hôm qua tôi đã đọc xong bài báo này (СВ).",
          ],
          [
            "Tương lai chắc chắn",
            "Завтра я напишу тебе письмо.",
            "Ngày mai tôi sẽ viết xong thư cho bạn (СВ).",
          ],
        ],
      },
    ],
  },
  {
    slug: "25-mau-cau-giao-tiep-hang-ngay",
    category: "conversation",
    categoryLabel: "Giao tiếp thực tế",
    level: "A1–A2",
    readTime: "5 phút đọc",
    date: "2026-12-12",
    featured: false,
    title:
      "Mẫu câu giao tiếp tiếng Nga thiết yếu khi gọi món, hỏi đường và làm quen",
    excerpt:
      "Tổng hợp những câu ngắn tự nhiên mà người Nga dùng hàng ngày, kèm lưu ý lịch sự khi xưng hô «Вы» và «ты».",
    previewRu: "Извините, подскажите, пожалуйста, где метро?",
    sections: [
      {
        heading: "1. Lịch sự mở lời: Вы và пожалуйста",
        paragraphs: [
          "Khi nói chuyện với người lạ, người lớn tuổi hoặc nhân viên phục vụ ở Nga, luôn dùng «Вы» (ông/bà/anh/chị) và từ «пожалуйста» (làm ơn / không có gì). Chỉ chuyển sang «ты» khi đã thân quen hoặc đối phương đề nghị.",
        ],
        examples: [
          [
            "Здравствуйте!",
            "Xin chào (lịch sự)",
            "Dùng mọi thời điểm trong ngày",
          ],
          [
            "Извините, где находится метро?",
            "Xin lỗi, ga tàu điện ngầm ở đâu?",
            "Hỏi đường nhanh gọn",
          ],
          [
            "Можно, пожалуйста, чашку кофе?",
            "Cho tôi một tách cà phê được không?",
            "Gọi đồ ở quán",
          ],
          [
            "Сколько это стоит?",
            "Cái này bao nhiêu tiền?",
            "Hỏi giá khi mua sắm",
          ],
          [
            "Повторите, пожалуйста, медленнее.",
            "Làm ơn nhắc lại chậm hơn một chút.",
            "Cứu nguy khi nghe chưa kịp",
          ],
        ],
      },
    ],
  },
  {
    slug: "lo-trinh-tu-hoc-tieng-nga-a1-den-b2",
    category: "roadmap",
    categoryLabel: "Lộ trình & Phương pháp",
    level: "A1–C2",
    readTime: "6 phút đọc",
    date: "2026-12-09",
    featured: false,
    title: "Lộ trình tự học tiếng Nga từ A1 đến B2: Mỗi ngày 20 phút bền bỉ",
    excerpt:
      "Tại sao học 20 phút mỗi ngày lại hiệu quả hơn dồn 3 tiếng cuối tuần? Cách phân bổ nghe, nói, đọc, viết theo từng cấp độ CEFR.",
    previewRu: "Маленькие шаги. Большие перемены.",
    sections: [
      {
        heading: "1. Nhịp học 4 bước cho người bận rộn",
        paragraphs: [
          "Tiếng Nga có hệ thống biến cách và trọng âm đòi hỏi sự lặp lại đều đặn để não bộ hình thành phản xạ tự nhiên. Bạn không cần học quá nhiều một lúc, chỉ cần giữ nhịp mỗi ngày:",
        ],
        examples: [
          [
            "Giai đoạn A1 (1–2 tháng)",
            "Đọc thông thạo Cyrillic, trọng âm, 500 từ vựng và câu hiện tại.",
            "Làm bài 30 câu có bật gợi ý",
          ],
          [
            "Giai đoạn A2 (2–3 tháng)",
            "Nắm đủ 6 cách cơ bản, quá khứ/tương lai, cặp động từ НСВ/СВ.",
            "Luyện xen kẽ Nghe & Ngữ pháp",
          ],
          [
            "Giai đoạn B1–B2",
            "Đọc bài dài, luyện dịch Việt–Nga, viết đoạn ngắn và phản xạ nói.",
            "Thử chế độ Thi 40–50 câu",
          ],
        ],
      },
      {
        heading: "2. Thực hành ngay tại Cổng người học",
        paragraphs: [
          "Sau khi đọc lý thuyết trên blog, hãy chuyển sang Cổng người học Russo để chọn bộ đề mẫu hoặc tạo bài luyện theo kỹ năng bạn muốn củng cố và lưu lại lịch sử tiến bộ.",
        ],
      },
    ],
  },
  {
    slug: "bi-mat-chu-yo-va-dau-mem-dau-cung",
    category: "pronunciation",
    categoryLabel: "Phát âm & Chữ cái",
    level: "A1–B1",
    readTime: "5 phút đọc",
    date: "2026-12-05",
    featured: false,
    title:
      "Chữ «Ё» hay mất dấu chấm và cách phân biệt dấu mềm (Ь) – dấu cứng (Ъ)",
    excerpt:
      "Tại sao sách báo tiếng Nga thường in «е» thay cho «ё» khiến người học đọc nhầm? Và hai chữ cái không phát âm Ь, Ъ thực chất làm nhiệm vụ gì?",
    previewRu: "Всё хорошо! Семья, объявление.",
    sections: [
      {
        heading: "1. Quy tắc vàng của chữ Ё",
        paragraphs: [
          "Chữ «ё» (đọc là /yô/) LUÔN mang trọng âm trong từ tiếng Nga (trừ một số từ ghép hiếm). Tuy nhiên trong báo chí, sách tiểu thuyết hoặc tin nhắn nhanh, người Nga thường viết «е» cho gọn — ví dụ «все» (tất cả mọi người, đọc là vsye) và «всё» (mọi thứ, đọc là vsyo).",
        ],
      },
      {
        heading: "2. Hai ký tự không phát âm nhưng đổi nghĩa cả từ",
        paragraphs: [
          "Dấu mềm «ь» (мягкий знак) làm phụ âm đứng trước nó phát âm mềm lại (lưỡi nâng nhẹ lên vòm miệng). Ví dụ «брат» (anh/em trai) khác hẳn «брать» (lấy/cầm). Trong khi đó dấu cứng «ъ» (твёрдый знак) tạo một khoảng ngắt nhẹ giữa tiền tố kết thúc bằng phụ âm và nguyên âm sau nó, như trong «объявление» (thông báo).",
        ],
      },
    ],
  },
];

export const cefrMilestones = [
  ["A1", "Khởi đầu", "Bảng chữ cái, phát âm cơ bản, chào hỏi và câu đơn."],
  [
    "A2",
    "Nền tảng",
    "6 cách danh từ, thì quá khứ/tương lai, giao tiếp quen thuộc.",
  ],
  ["B1", "Độc lập", "Kể chuyện, bày tỏ quan điểm, đọc hiểu bài báo ngắn."],
  ["B2", "Vững vàng", "Thảo luận chủ đề xã hội, hiểu sắc thái và thể động từ."],
  ["C1", "Thành thạo", "Văn phong học thuật, thành ngữ và lập luận mạch lạc."],
  [
    "C2",
    "Tinh thông",
    "Sắc thái văn chương, diễn đạt tự nhiên như người bản xứ.",
  ],
];

export const quickTips = [
  [
    "Аканье",
    "Nguyên âm О không mang trọng âm sẽ đọc mở nhẹ gần như А. Ví dụ: спасибо → spa-SI-ba.",
  ],
  [
    "3 chữ dễ nhầm nhất",
    "В = /v/, Н = /n/, Р = /r/. Hãy đọc to 10 biển hiệu tiếng Nga mỗi ngày để mắt quen phản xạ.",
  ],
  [
    "Луна & Солнце",
    "Trong từ «солнце» (mặt trời), chữ л bị câm nên đọc gọn là «sôn-xê». Đừng ngại tra trọng âm trước khi nói.",
  ],
];

export function getBlogPost(slug) {
  return blogPosts.find((post) => post.slug === slug) || null;
}
