"use client";

import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { isAdminWorkspaceUser, landingPathFor } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";

export default function NotFound() {
  const { user, lang } = useTrainer();
  const hasWorkspace = isAdminWorkspaceUser(user);
  const targetHref = user ? landingPathFor(user) : "/portal";
  return (
    <section className="panel empty">
      <h1>{pick(lang, "Không tìm thấy trang", "Страница не найдена")}</h1>
      <div className="result-actions">
        <Link className="primary" href="/">
          {pick(lang, "Về Blog tiếng Nga", "На главную блога")}
        </Link>
        <Link className="secondary" href={targetHref}>
          {hasWorkspace
            ? pick(lang, "Về Khu quản lý", "В панель управления")
            : pick(lang, "Vào Cổng người học", "В учебный портал")}
        </Link>
      </div>
    </section>
  );
}
