import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

export function Pagination({ page, hasMore, disabled, onChange }) {
  const { lang } = useTrainer();
  return (
    <div className="result-actions pagination">
      <button
        className="secondary"
        disabled={disabled || page === 0}
        onClick={() => onChange(page - 1)}
      >
        {pick(lang, "Trang trước", "Назад")}
      </button>
      <span>{pick(lang, `Trang ${page + 1}`, `Стр. ${page + 1}`)}</span>
      <button
        className="secondary"
        disabled={disabled || !hasMore}
        onClick={() => onChange(page + 1)}
      >
        {pick(lang, "Trang sau", "Вперёд")}
      </button>
    </div>
  );
}
