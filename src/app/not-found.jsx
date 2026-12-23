"use client";

import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

export default function NotFound() {
  const { lang } = useTrainer();
  return (
    <section className="panel empty">
      <h1>{pick(lang, "Không tìm thấy trang", "Страница не найдена")}</h1>
      <div className="result-actions">
        <Link className="primary" href="/">
          {pick(lang, "Về Blog tiếng Nga", "На главную блога")}
        </Link>
        <Link className="secondary" href="/portal">
          {pick(lang, "Vào Cổng người học", "В учебный портал")}
        </Link>
      </div>
    </section>
  );
}
