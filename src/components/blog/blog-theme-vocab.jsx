"use client";

import { useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useRussoTheme } from "@/lib/client/theme";
import { themeVocabFor } from "@/lib/shared/blog-theme-vocab";
import { pick } from "@/lib/shared/i18n";
import { BlogVocabCard } from "./blog-vocab-card";

// Both fill whole rows of the grid, which has three, two or one columns.
const FIRST_COUNT = 6;
const MORE_COUNT = 12;

/** The new words that go with the interface theme in use. */
export function BlogThemeVocab() {
  const { lang } = useTrainer();
  const theme = useRussoTheme();
  const [visibleCount, setVisibleCount] = useState(FIRST_COUNT);
  const sectionRef = useRef(null);
  const { symbol, titleVi, titleRu, words } = themeVocabFor(theme);
  const shown = words.slice(0, visibleCount);
  const next = Math.min(MORE_COUNT, words.length - shown.length);

  const collapse = () => {
    setVisibleCount(FIRST_COUNT);
    // The button sits far below the few words that stay.
    sectionRef.current?.scrollIntoView({ block: "start" });
  };

  return (
    <section className="blog-section blog-theme-vocab" ref={sectionRef}>
      <div className="blog-section-head">
        <div>
          <div className="eyebrow">
            {pick(
              lang,
              "TỪ MỚI THEO CHỦ ĐỀ ĐANG CHỌN",
              "СЛОВА ПО ВЫБРАННОЙ ТЕМЕ",
            )}
          </div>
          <h2>
            <span aria-hidden="true">{symbol}</span>{" "}
            {pick(lang, titleVi, titleRu)}
          </h2>
          <p>
            {pick(
              lang,
              "Đổi chủ đề giao diện để xem bộ từ khác.",
              "Смените тему оформления, чтобы увидеть другие слова.",
            )}
          </p>
        </div>
      </div>
      <div className="blog-category-panel blog-vocab-grid" key={theme}>
        {shown.map((item) => (
          <BlogVocabCard key={item.word} item={item} />
        ))}
      </div>
      <div className="result-actions blog-load-more">
        <span className="muted" role="status">
          {pick(
            lang,
            `Đang hiển thị ${shown.length} / ${words.length} từ`,
            `Показано слов: ${shown.length} из ${words.length}`,
          )}
        </span>
        <div className="blog-theme-vocab-buttons">
          {shown.length > FIRST_COUNT && (
            <button type="button" className="secondary" onClick={collapse}>
              {pick(lang, "Thu gọn", "Свернуть")}
            </button>
          )}
          {next > 0 && (
            <button
              type="button"
              className="secondary"
              onClick={() => setVisibleCount(shown.length + MORE_COUNT)}
            >
              {pick(lang, `Xem thêm ${next} từ`, `Показать ещё ${next}`)}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
