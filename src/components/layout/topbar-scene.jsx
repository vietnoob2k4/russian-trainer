import { SeasonFall } from "@/components/ui/season-art";

/**
 * The scenery behind the top bar of the signed-in pages, one for each theme:
 * a drifting skyline and falling letters, stars, snow or petals. Lanterns and
 * baubles hang over it at Tết and Christmas.
 */
export function TopbarScene({ theme }) {
  const hangs = theme === "tet" || theme === "christmas";
  return (
    <div className={`topbar-scene topbar-scene-${theme}`} aria-hidden="true">
      <span className="topbar-scene-land" />
      <SeasonFall theme={theme} />
      <SeasonFall theme={theme} />
      <SeasonFall theme={theme} />
      {hangs && (
        <span className="topbar-scene-hang">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
    </div>
  );
}
