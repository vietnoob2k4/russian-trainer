/** Moving parts of each picture; they hang from the still `base` layer. */
const SWINGING = {
  tet: ["lanterns"],
  christmas: ["ball-1", "ball-2"],
};
const FLAKES = 7;

/** Petals, snow, stars or letters falling over the box it is placed in. */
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
 * The picture of the Tết or Christmas theme, with swinging lanterns or baubles
 * and petals or snow falling over the card it stands in. That card carries the
 * class `season-card`. Decoration only: hide it from assistive technology.
 */
export function SeasonArt({ theme, className = "" }) {
  const layer = (name) => `/images/season/${theme}-${name}.webp`;
  return (
    <>
      <SeasonFall theme={theme} />
      <span className={`season-art ${className}`}>
        {SWINGING[theme].map((name) => (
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
