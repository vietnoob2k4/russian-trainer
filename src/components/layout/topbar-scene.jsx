import { SEASONS, SeasonFall } from "@/components/ui/season-art";

/**
 * The scenery behind the top bar of the signed-in pages and behind the header
 * and the footer of the blog and the login page, one for each theme: a drifting
 * skyline and falling letters, stars, snow, petals or leaves.
 * Lanterns, baubles or pumpkins hang over it in the seasonal themes.
 */
export function TopbarScene({ theme }) {
  return (
    <div className={`topbar-scene topbar-scene-${theme}`} aria-hidden="true">
      <span className="topbar-scene-land" />
      <SeasonFall theme={theme} />
      <SeasonFall theme={theme} />
      <SeasonFall theme={theme} />
      {SEASONS[theme] && (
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
