/**
 * The seasonal themes: the moving parts of each picture, which hang from its
 * still `base` layer, and the words beside it in Vietnamese and Russian.
 */
export const SEASONS = {
  tet: {
    swinging: ["lanterns"],
    greeting: ["Chúc mừng Năm mới", "С праздником Тет!"],
    mood: ["Sắc xuân rạng rỡ", "Весна и удача"],
  },
  christmas: {
    swinging: ["ball-1", "ball-2"],
    greeting: ["Giáng sinh an lành", "С Рождеством!"],
    mood: ["Mùa đông nước Nga", "Зимнее настроение"],
  },
  halloween: {
    swinging: ["pumpkin", "ghost"],
    greeting: ["Halloween vui vẻ", "С Хэллоуином!"],
    mood: ["Đêm trăng bí ngô", "Тыквы и луна"],
  },
  "new-year": {
    swinging: ["star-1", "star-2"],
    greeting: ["Chúc mừng năm mới!", "С Новым годом!"],
    mood: ["Pháo hoa & Giao thừa", "Салют и полночь"],
  },
  "mid-autumn": {
    swinging: ["lantern"],
    greeting: ["Trung thu đoàn viên", "С праздником луны!"],
    mood: ["Trăng rằm & Đèn sao", "Луна и фонарики"],
  },
};
const FLAKES = 7;

/** Petals, snow, leaves, stars or letters falling over the box it is in. */
export function SeasonFall({ theme }) {
  return (
    <span className={`season-fall season-fall-${theme}`}>
      {Array.from({ length: FLAKES }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

/**
 * The picture of a seasonal theme, with its swinging parts and petals, snow or
 * leaves falling over the card it stands in. That card carries the class
 * `season-card`. Decoration only: hide it from assistive technology.
 */
export function SeasonArt({ theme, className = "" }) {
  const layer = (name) => `/images/season/${theme}-${name}.webp`;
  return (
    <>
      <SeasonFall theme={theme} />
      <span className={`season-art ${className}`}>
        {SEASONS[theme].swinging.map((name) => (
          <img
            key={name}
            src={layer(name)}
            alt=""
            draggable={false}
            className={`season-swing season-swing-${name}`}
          />
        ))}
        <img src={layer("base")} alt="" draggable={false} />
      </span>
    </>
  );
}
