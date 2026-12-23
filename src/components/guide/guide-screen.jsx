"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

export function GuideScreen() {
  const { lang } = useTrainer();

  return (
    <>
      <div className="eyebrow">
        {pick(lang, "HỌC THEO NHỊP CỦA BẠN", "ЗАНИМАЙТЕСЬ В СВОЁМ ТЕМПЕ")}
      </div>
      <h1>
        {pick(
          lang,
          <>
            Ít hơn, nhưng <em>đều đặn hơn.</em>
          </>,
          <>
            Меньше за раз, но <em>регулярнее.</em>
          </>,
        )}
      </h1>
      <section className="panel guide">
        <h2>{pick(lang, "Bắt đầu từ đâu?", "С чего начать?")}</h2>
        <p>
          {pick(
            lang,
            "Chọn A1 nếu mới học bảng chữ cái, từ vựng cơ bản và câu đơn. A2 luyện biến cách, các thì và giao tiếp quen thuộc. B1–C2 tăng dần độ phức tạp của câu, lập luận và sắc thái.",
            "Выберите A1, если осваиваете алфавит, базовую лексику и простые фразы. A2 подходит для падежей, времён и бытового общения. Уровни B1–C2 постепенно усложняют синтаксис, аргументацию и оттенки смысла.",
          )}
        </p>

        <h2>{pick(lang, "Hai chế độ làm bài", "Два режима занятий")}</h2>
        <p>
          {pick(
            lang,
            "Luyện tập: trắc nghiệm hiện đúng/sai và giải thích ngay khi chọn; câu nhập tự do có nút kiểm tra. Thi: không hiện đáp án, gợi ý hay điểm trong lúc làm; phải trả lời đủ tất cả câu mới nộp để chấm điểm.",
            "Тренировка: тестовые вопросы сразу показывают правильность и разбор; открытые ответы проверяются кнопкой. Экзамен: ответы, подсказки и баллы скрыты до сдачи всех заданий.",
          )}
        </p>

        <h2>
          {pick(
            lang,
            "Rèn đủ nghe, nói, đọc, viết",
            "Все четыре навыка: чтение, аудирование, речь и письмо",
          )}
        </h2>
        <p>
          {pick(
            lang,
            "Chọn Toàn diện để kết hợp đọc hiểu, điền từ, sửa lỗi ngữ pháp, dịch, sắp xếp câu, hội thoại, nhìn ảnh, nghe hiểu, chính tả, viết và nói. Chọn riêng một kỹ năng nếu muốn tập trung; kho cần đủ câu phù hợp hoặc bạn có thể chủ động tạo đề AI mới.",
            "Выберите комплексный профиль, чтобы сочетать чтение, пропуски, исправление ошибок, перевод, порядок слов, диалоги, задания по картинкам, аудирование, диктант, письмо и устную речь. Или сфокусируйтесь на одном навыке.",
          )}
        </p>
        <p>
          {pick(
            lang,
            "Bài nghe có thể phát lại và đổi tốc độ. Kịch bản chỉ hiện trong phần giải thích sau khi chấm. Bản nghe là giọng tổng hợp được lưu sẵn, không tốn lượt AI khi phát lại.",
            "Аудиозаписи можно переслушивать с разной скоростью. Текст аудио открывается только в разборе после проверки. Записи хранятся заранее и не расходуют вызовы ИИ при повторе.",
          )}
        </p>
        <p>
          {pick(
            lang,
            "Ở bài nói, bấm ghi âm và cấp quyền micro khi muốn luyện. Mỗi lượt tối đa 60 giây; bản ghi tự lưu khi có kết nối DB. Có thể tự nhập lời nói hoặc dùng Chép lời bằng AI. Nút này gửi âm thanh đến OpenAI; chấm nội dung từ bản chép lời không phải đo phát âm.",
            "В заданиях на говорение нажмите запись (до 60 секунд); при подключённой БД аудио сохраняется в истории. Текст можно ввести вручную или распознать через OpenAI — проверка оценивает смысл и грамматику текста, а не акцент.",
          )}
        </p>
        <p>
          {pick(
            lang,
            "Câu viết/nói trong bộ mẫu có rubric và đoạn minh họa. Khi chưa chấm AI, app ghi rõ chưa có điểm và không tính những câu này là sai. Điểm theo kỹ năng cho biết phần nào đã chấm, phần nào cần tự đối chiếu. Muốn chấm bằng AI, dùng nút chấm riêng khi luyện hoặc nút nộp kèm chấm tự luận ở cuối bài.",
            "Открытые задания в базовом наборе содержат критерии и образец. До проверки ИИ они отмечены без балла и не считаются ошибкой. Для оценки ИИ используйте отдельную кнопку при тренировке или общую проверку при сдаче.",
          )}
        </p>

        <h2>{pick(lang, "Gợi ý khi cần", "Подсказки при необходимости")}</h2>
        <p>
          {pick(
            lang,
            "Bật gợi ý trước khi bắt đầu để có nút trợ giúp trong từng câu. Hãy thử tự làm trước khi bấm. Mỗi bài có 30, 40 hoặc 50 câu.",
            "Включите подсказки до старта, чтобы открывать наводящий совет в вопросах. Сначала постарайтесь ответить самостоятельно. В тесте 30, 40 или 50 заданий.",
          )}
        </p>

        <h2>
          {pick(
            lang,
            "Kho đề và đề ngẫu nhiên",
            "Банк тестов и случайные подборки",
          )}
        </h2>
        <p>
          {pick(
            lang,
            "Chọn một đề đã lưu hoặc ghép đề ngẫu nhiên từ ngân hàng câu hỏi theo trình độ và chủ đề. Hai chức năng này không gọi AI ra đề. Khi kho chưa đủ câu, ứng dụng báo để bạn chọn đề khác hoặc chủ động tạo mới.",
            "Откройте сохранённый вариант или соберите случайную подборку по уровню и теме. Оба режима работают по базе без обращения к ИИ.",
          )}
        </p>

        <h2>
          {pick(
            lang,
            "AI ra đề và chấm thế nào?",
            "Как ИИ составляет и проверяет тесты?",
          )}
        </h2>
        <p>
          {pick(
            lang,
            "AI chỉ tạo đề khi bạn nhấn “Tạo đề mới bằng AI”, sau đó đề được lưu vào MongoDB. Trắc nghiệm được so với đáp án có sẵn; câu viết có thể được AI chấm và góp ý bằng tiếng Việt. Kết quả chấm cùng câu hỏi và câu trả lời được lưu để tái sử dụng. Điểm được tính trung bình trên thang 100; câu bỏ trống nhận 0 điểm.",
            "ИИ создаёт новый тест только по кнопке генерации и сразу сохраняет его в MongoDB. Закрытые вопросы сверяются по ключу; открытые ответы могут проверяться ИИ (в режиме Русский разбор даётся полностью на русском языке). Итоговый балл считается по 100-балльной шкале.",
          )}
        </p>
        <p>
          {pick(
            lang,
            "Bài mẫu dùng câu hỏi cố định. Thư mục Drive là tài liệu tham khảo, ứng dụng chưa tự đồng bộ tài liệu từ thư mục. Kết quả luyện tập không xác nhận trình độ CEFR tổng thể; góp ý AI có thể cần xem xét lại.",
            "Базовый набор содержит фиксированные вопросы. Ссылка на Google Drive дана как справочный материал. Итоги тренажёра не заменяют официальный экзамен ТРКИ/CEFR.",
          )}
        </p>

        <h2>
          {pick(
            lang,
            "Đọc lại lỗi, rồi thử thêm một lần",
            "Разбирайте ошибки и пробуйте снова",
          )}
        </h2>
        <p>
          {pick(
            lang,
            "Sau khi nộp, xem câu trả lời, đáp án và giải thích. Tự đặt một câu tương tự bằng tiếng Nga rồi luyện lại vào ngày hôm sau.",
            "После завершения сравните свой ответ с правильным, прочитайте комментарий и составьте аналогичную фразу по-русски.",
          )}
        </p>

        <h2>
          {pick(lang, "Thông tin của bạn", "Хранение данных и приватность")}
        </h2>
        <p>
          {pick(
            lang,
            "Khi kết nối MongoDB, lịch sử lưu điểm, thời gian, chế độ làm bài, toàn bộ câu trả lời và kết quả từng câu theo tài khoản DB để bạn xem lại. Trình duyệt lưu thêm tóm tắt 50 bài gần nhất. Bài đang làm được lưu nháp theo tài khoản và tự khôi phục khi mở lại trong vài giờ; không có MongoDB thì tải lại trang sẽ mất bài chưa nộp.",
            "При подключении MongoDB баллы, время, режим и все ответы сохраняются в истории аккаунта. В браузере также хранится сводка последних 50 попыток. Неотправленный тест сохраняется как черновик аккаунта и восстанавливается в течение нескольких часов; без MongoDB он теряется при перезагрузке страницы.",
          )}
        </p>
        <p>
          {pick(
            lang,
            "Tài khoản DB được cấu hình trong appsettings.local.json của dự án. Backend tự kết nối; mật khẩu không gửi xuống giao diện hay lưu trong trình duyệt. Câu tự luận chưa có kết quả chấm phù hợp sẽ được gửi tới OpenAI. Không cần nhập thông tin cá nhân vào bài viết.",
            "Параметры БД настраиваются на стороне сервера в appsettings.local.json и не передаются в браузер. Для проверки открытых заданий текст отправляется в OpenAI — не указывайте в ответах личные данные.",
          )}
        </p>
      </section>
    </>
  );
}
