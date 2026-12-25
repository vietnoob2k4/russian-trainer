/** Shared bilingual UI strings repeated across screens. */
export const COMMON_STRINGS = {
  cancel: { vi: "Hủy", ru: "Отмена" },
  close: { vi: "Đóng", ru: "Закрыть" },
  retry: { vi: "Thử lại", ru: "Повторить" },
  save: { vi: "Lưu", ru: "Сохранить" },
  saving: { vi: "Đang lưu…", ru: "Сохранение…" },
  delete: { vi: "Xóa", ru: "Удалить" },
  edit: { vi: "Sửa", ru: "Изменить" },
  search: { vi: "Tìm kiếm", ru: "Поиск" },
  reset: { vi: "Đặt lại", ru: "Сбросить" },
  loading: { vi: "Đang tải…", ru: "Загрузка…" },
  loadMore: { vi: "Xem thêm", ru: "Показать ещё" },
  back: { vi: "Quay lại", ru: "Назад" },
  confirm: { vi: "Xác nhận", ru: "Подтвердить" },
  noData: { vi: "Chưa có dữ liệu.", ru: "Нет данных." },
};

export function commonText(key, lang = "vi-ru") {
  const entry = COMMON_STRINGS[key];
  if (!entry) return key;
  return lang === "ru" ? entry.ru : entry.vi;
}
