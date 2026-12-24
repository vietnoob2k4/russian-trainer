"use client";

import { useEffect, useRef, useState } from "react";
import { cefrDetails } from "@/lib/shared/cefr-details";
import { pick } from "@/lib/shared/i18n";

/** The A1–C2 map: pressing a level explains it below, pressing again closes. */
export function BlogRoadmap({ milestones, lang, isXhcn, onShowPosts }) {
  const [selected, setSelected] = useState(null);
  const panelRef = useRef(null);
  const detail = selected && cefrDetails[selected];
  const milestone = milestones.find(([level]) => level === selected);
  const t = (pair) => pick(lang, pair[0], pair[1]);

  // On narrow screens the panel opens below the visible cards.
  useEffect(() => {
    if (!selected) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    panelRef.current?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "nearest",
    });
  }, [selected]);

  return (
    <>
      <p className="blog-roadmap-hint">
        {pick(
          lang,
          "Nhấn vào từng cấp độ để xem giải thích chi tiết.",
          "Нажмите на уровень, чтобы увидеть подробное описание.",
        )}
      </p>
      <div className="blog-roadmap">
        {milestones.map(([level, name, desc]) => {
          const open = level === selected;
          return (
            <button
              type="button"
              key={level}
              className={`blog-milestone${open ? " highlight" : ""}`}
              aria-expanded={open}
              aria-controls="blog-level-detail"
              onClick={() => setSelected(open ? null : level)}
            >
              <span className="blog-level-badge">
                {isXhcn && open ? `★ ${level}` : level}
              </span>
              <strong>{name}</strong>
              <span className="blog-milestone-desc">{desc}</span>
            </button>
          );
        })}
      </div>

      <div id="blog-level-detail" ref={panelRef} aria-live="polite">
        {detail && (
          <article className="blog-level-detail">
            <div className="blog-level-head">
              <h3>
                {selected} · {milestone?.[1]}
              </h3>
              <button
                type="button"
                className="blog-level-close"
                aria-label={pick(lang, "Đóng giải thích", "Закрыть описание")}
                onClick={() => setSelected(null)}
              >
                ×
              </button>
            </div>
            <p>{t(detail.summary)}</p>
            <dl className="blog-level-facts">
              <div>
                <dt>{pick(lang, "Vốn từ", "Словарный запас")}</dt>
                <dd>{t(detail.words)}</dd>
              </div>
              <div>
                <dt>{pick(lang, "Kỳ thi tương ứng", "Экзамен")}</dt>
                <dd>{t(detail.exam)}</dd>
              </div>
            </dl>
            <div className="blog-level-columns">
              <section>
                <h4>{pick(lang, "Bạn làm được gì", "Что вы умеете")}</h4>
                <ul>
                  {detail.canDo.map((item) => (
                    <li key={item[0]}>{t(item)}</li>
                  ))}
                </ul>
              </section>
              <section>
                <h4>{pick(lang, "Ngữ pháp trọng tâm", "Грамматика")}</h4>
                <ul>
                  {detail.grammar.map((item) => (
                    <li key={item[0]}>{t(item)}</li>
                  ))}
                </ul>
              </section>
            </div>
            <blockquote>
              <strong lang="ru">{detail.example[0]}</strong>
              {lang !== "ru" && <span>{detail.example[1]}</span>}
            </blockquote>
            <p>
              <strong>{pick(lang, "Gợi ý học: ", "Совет: ")}</strong>
              {t(detail.tip)}
            </p>
            <button
              type="button"
              className="blog-level-posts"
              onClick={() => onShowPosts(selected)}
            >
              {pick(
                lang,
                `Xem bài viết trình độ ${selected} →`,
                `Статьи уровня ${selected} →`,
              )}
            </button>
          </article>
        )}
      </div>
    </>
  );
}
