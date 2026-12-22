export function Pagination({ page, hasMore, disabled, onChange }) {
  return (
    <div className="result-actions pagination">
      <button
        className="secondary"
        disabled={disabled || page === 0}
        onClick={() => onChange(page - 1)}
      >
        Trang trước
      </button>
      <span>Trang {page + 1}</span>
      <button
        className="secondary"
        disabled={disabled || !hasMore}
        onClick={() => onChange(page + 1)}
      >
        Trang sau
      </button>
    </div>
  );
}
