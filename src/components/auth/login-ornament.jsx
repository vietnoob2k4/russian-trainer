"use client";

import { useRef, useState } from "react";
import { pick } from "@/lib/shared/i18n";

/** Moves `element` once, unless the visitor asked for less motion. */
function play(element, frames, options) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return element.animate(frames, options);
}

/** A thing that hangs from its upper edge swings out and settles. */
function swing(element, degrees) {
  const turns = [0, 1, -0.75, 0.45, -0.2, 0];
  play(
    element,
    turns.map((turn) => ({ rotate: `${turn * degrees}deg` })),
    { duration: 1100, easing: "ease-in-out" },
  );
}

const range = (length) => Array.from({ length }, (_, i) => i);
const toggled = (list, item) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

/** The one part of an ornament that the keyboard reaches as well. */
function Key({ className, label, ...props }) {
  return (
    <button
      type="button"
      className={`ornament-key ${className}`}
      aria-label={label}
      title={label}
      {...props}
    />
  );
}

/**
 * A line in `loops` arcs along the upper edge of the card. `children(loop, i)`
 * draws piece `i` of an arc and is given its place on the line.
 */
function Garland({ loops, pieces, sag, children }) {
  return (
    <div className="ornament-garland" aria-hidden="true">
      {range(loops).map((loop) => (
        <span key={loop} className="ornament-loop">
          <svg viewBox={`0 0 100 ${sag + 2}`} preserveAspectRatio="none">
            <path d={`M0 1Q50 ${sag * 2 + 1} 100 1`} />
          </svg>
          {range(pieces).map((i) => {
            const t = (i + 0.5) / pieces;
            return children(loop, i, {
              left: `${t * 100}%`,
              top: 4 * sag * t * (1 - t),
            });
          })}
        </span>
      ))}
    </div>
  );
}

const BULB_LOOPS = 6;
const BULBS_PER_LOOP = 5;
const SIDE_BULBS = { left: 6, right: 4 };
const BULB_COLORS = ["#ff4d4f", "#ffd43b", "#4ade80", "#62b0ff", "#ff9d3c"];
const ALL_BULBS = [
  ...range(BULB_LOOPS * BULBS_PER_LOOP),
  ...Object.entries(SIDE_BULBS).flatMap(([side, count]) =>
    range(count).map((i) => `${side}-${i}`),
  ),
];

/** Christmas: a tap turns a bulb off or on, the pull cord all of them. */
function Lights({ lang, say }) {
  const [off, setOff] = useState([]);

  const bulb = (id, i, style) => (
    <i
      key={id}
      className="ornament-bulb"
      data-off={off.includes(id) || undefined}
      style={{ ...style, "--i": i, "--color": BULB_COLORS[i % 5] }}
      onPointerEnter={(e) => swing(e.currentTarget, 16)}
      onClick={() => setOff(toggled(off, id))}
    />
  );

  return (
    <>
      <Garland loops={BULB_LOOPS} pieces={BULBS_PER_LOOP} sag={14}>
        {(loop, i, style) => {
          const id = loop * BULBS_PER_LOOP + i;
          return bulb(id, id, style);
        }}
      </Garland>
      {Object.entries(SIDE_BULBS).map(([side, count]) => (
        <div
          key={side}
          className={`ornament-strand is-${side}`}
          style={{ height: count * 46 }}
          aria-hidden="true"
        >
          {range(count).map((i) =>
            bulb(`${side}-${i}`, i + 2, { top: i * 46 + 26 }),
          )}
        </div>
      ))}
      <Key
        className="ornament-cord"
        label={
          off.length
            ? pick(lang, "Bật cả dây đèn", "Включить гирлянду")
            : pick(lang, "Tắt cả dây đèn", "Выключить гирлянду")
        }
        onClick={(e) => {
          play(
            e.currentTarget,
            [
              { translate: "0 0" },
              { translate: "0 12px", offset: 0.35 },
              { translate: "0 -3px", offset: 0.7 },
              { translate: "0 0" },
            ],
            { duration: 420, easing: "ease-out" },
          );
          setOff(off.length ? [] : ALL_BULBS);
          if (off.length) say();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 1l3.1 7.3 7.9.7-6 5.2 1.8 7.8L12 17.9 5.2 22 7 14.2 1 9l7.9-.7z" />
        </svg>
      </Key>
    </>
  );
}

const WEB_SPOKES = [100, 90, 97, 90, 100];
const WEB_RINGS = [0.26, 0.46, 0.68, 0.92];

/** A web spun in the upper left corner of a box of 100 by 100. */
const webPath = (() => {
  const point = (spoke, ring) => {
    const angle = (spoke * Math.PI) / 8;
    const reach = WEB_SPOKES[spoke] * ring;
    return [Math.cos(angle) * reach, Math.sin(angle) * reach];
  };
  const text = (p) => p.map((n) => n.toFixed(1)).join(" ");
  const spokes = WEB_SPOKES.map((_, i) => `M0 0L${text(point(i, 1))}`);
  const rings = WEB_RINGS.flatMap((ring) =>
    range(4).map((i) => {
      const [a, b] = [point(i, ring), point(i + 1, ring)];
      // The threads sag towards the corner.
      const middle = [0, 1].map((axis) => (a[axis] + b[axis]) * 0.43);
      return `M${text(a)}Q${text(middle)} ${text(b)}`;
    }),
  );
  return [...spokes, ...rings].join("");
})();

/** Halloween: the webs quiver, the spider lets itself down and climbs back. */
function Webs({ lang, say }) {
  const [low, setLow] = useState(false);
  const pluck = (e) =>
    play(
      e.currentTarget.previousElementSibling,
      [1, 1.09, 0.95, 1.04, 0.98, 1].map((size, i) => ({
        transform: `scale(${size}) skewX(${i % 2 ? 4 : i ? -3 : 0}deg)`,
      })),
      { duration: 700, easing: "ease-out" },
    );
  return (
    <>
      <div className="ornament-webs" aria-hidden="true">
        {["top-left", "top-right", "bottom-right"].map((corner) => (
          <svg
            key={corner}
            className={`ornament-web is-${corner}`}
            viewBox="0 0 100 100"
          >
            <path d={webPath} />
            <path
              d="M0 0H98L0 98Z"
              className="ornament-hit"
              onPointerEnter={pluck}
              onClick={pluck}
            />
          </svg>
        ))}
      </div>
      <Key
        className="ornament-spider"
        label={pick(lang, "Chọc con nhện", "Потревожить паука")}
        data-low={low || undefined}
        onClick={() => {
          setLow(!low);
          if (!low) say();
        }}
      >
        <svg viewBox="0 0 48 44" aria-hidden="true">
          <path
            className="ornament-legs"
            d="M18 20Q8 10 5 18M17 24Q6 18 2 28M17 28Q8 28 5 38M20 31Q14 34 14 42M30 20Q40 10 43 18M31 24Q42 18 46 28M31 28Q40 28 43 38M28 31Q34 34 34 42"
          />
          <ellipse cx="24" cy="17" rx="10.5" ry="11.5" fill="#8f63c9" />
          <path d="M24 9l3.5 5-3.5 5-3.5-5z" fill="#ffb454" />
          <circle cx="24" cy="30" r="8" fill="#a57bdc" />
          <circle cx="20.8" cy="30.5" r="2.9" fill="#fff" />
          <circle cx="27.2" cy="30.5" r="2.9" fill="#fff" />
          <circle cx="21.2" cy="31.2" r="1.4" fill="#24123d" />
          <circle cx="26.8" cy="31.2" r="1.4" fill="#24123d" />
        </svg>
      </Key>
    </>
  );
}

// x, y, size, turn
const BLOSSOMS = [
  [303, 47, 1.25, 10],
  [262, 40, 1.05, 40],
  [226, 58, 0.95, 5],
  [186, 41, 1.05, 25],
  [146, 55, 0.85, 50],
  [108, 45, 0.95, 15],
  [292, 92, 1, 30],
  [310, 126, 1.1, 0],
  [286, 152, 0.8, 45],
];
const BUDS = [
  [246, 20, 20],
  [208, 25, -10],
  [168, 22, 15],
  [128, 28, -20],
  [72, 40, -60],
  [44, 52, -80],
  [314, 178, 175],
  [282, 14, 25],
];

function Blossom({ x, y, size, turn }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <g className="ornament-blossom">
        {range(5).map((i) => (
          <path
            key={i}
            d="M0 0C-9 -4 -10 -14 -3.5 -16.5L0 -14.5L3.5 -16.5C10 -14 9 -4 0 0Z"
            transform={`rotate(${i * 72})`}
            fill="url(#ornament-pink)"
          />
        ))}
        {range(5).map((i) => (
          <path
            key={i}
            d="M0 0V-6.5"
            transform={`rotate(${i * 72 + 36})`}
            className="ornament-stamen"
          />
        ))}
        <circle r="2.4" fill="#c22f55" />
      </g>
    </g>
  );
}

/** Tết: a peach branch. Buds open at a tap; a shake brings petals down. */
function PeachBranch({ lang, say }) {
  const branch = useRef(null);
  const [open, setOpen] = useState([]);
  const [petals, setPetals] = useState([]);

  function shake() {
    const motion = play(
      branch.current,
      [0, -3, 2.4, -1.6, 0.8, 0].map((turn) => ({ rotate: `${turn}deg` })),
      { duration: 900, easing: "ease-in-out" },
    );
    if (!motion) return;
    const batch = Date.now();
    setPetals((old) => [
      // However fast they click, the page draws no more than this.
      ...old.slice(-36),
      ...range(12).map((i) => ({
        id: `${batch}-${i}`,
        "--x": `${4 + Math.random() * 88}%`,
        "--drift": `${Math.round(-90 + Math.random() * 110)}px`,
        "--fall": `${Math.round(260 + Math.random() * 240)}px`,
        "--size": `${Math.round(9 + Math.random() * 6)}px`,
        "--time": `${(2.6 + Math.random() * 1.8).toFixed(2)}s`,
        "--wait": `${(Math.random() * 0.4).toFixed(2)}s`,
      })),
    ]);
  }

  return (
    <>
      <div className="ornament-branch" aria-hidden="true">
        <svg ref={branch} viewBox="0 0 340 200" onClick={shake}>
          <defs>
            <radialGradient id="ornament-pink" cx="0.5" cy="1" r="1">
              <stop offset="0" stopColor="#e2517b" />
              <stop offset="0.45" stopColor="#f893ad" />
              <stop offset="1" stopColor="#ffd9e2" />
            </radialGradient>
          </defs>
          <g className="ornament-wood">
            <path
              d="M340 34C316 34 300 46 276 46S236 52 214 48"
              strokeWidth="9"
            />
            <path
              d="M216 48C190 44 168 52 146 50S108 46 92 44"
              strokeWidth="5.5"
            />
            <path d="M94 44C76 40 62 46 44 52" strokeWidth="3" />
            <path
              d="M318 36C300 62 296 84 302 108S314 150 314 176"
              strokeWidth="5.5"
            />
            <path
              d="M276 46C284 36 284 28 282 16M250 48C250 38 248 30 246 22M214 48C212 40 210 34 208 27M172 50C172 40 170 32 168 24M134 49C132 42 130 36 128 30M299 92C288 100 276 108 268 116M306 128C296 138 290 144 286 152"
              strokeWidth="2.6"
            />
          </g>
          <g className="ornament-leaves">
            <path d="M196 47q-4 14 6 22q6-12-6-22zM120 46q-10 8-6 19q11-6 6-19zM304 110q14 2 19 13q-14 2-19-13zM238 48q8-10 6-20q-11 7-6 20z" />
          </g>
          {BLOSSOMS.map(([x, y, size, turn]) => (
            <Blossom key={`${x}-${y}`} x={x} y={y} size={size} turn={turn} />
          ))}
          {BUDS.map(([x, y, turn], i) =>
            open.includes(i) ? (
              <Blossom key={i} x={x} y={y} size={0.82} turn={turn} />
            ) : (
              <g
                key={i}
                className="ornament-bud"
                transform={`translate(${x} ${y}) rotate(${turn})`}
                onClick={() => setOpen([...open, i])}
              >
                <circle cy="-4" r="13" className="ornament-hit" />
                <path
                  d="M0 2C-7 0 -7 -9 0 -13C7 -9 7 0 0 2Z"
                  fill="url(#ornament-pink)"
                />
                <path d="M-4 0Q0 -5 4 0Q2 4 0 4T-4 0Z" fill="#7c9a3e" />
              </g>
            ),
          )}
        </svg>
        {petals.map(({ id, ...style }) => (
          <i
            key={id}
            className="ornament-petal"
            style={style}
            onAnimationEnd={() =>
              setPetals((old) => old.filter((petal) => petal.id !== id))
            }
          />
        ))}
      </div>
      <Key
        className="ornament-envelope"
        label={pick(lang, "Rung cành đào", "Встряхнуть ветку персика")}
        onClick={(e) => {
          swing(e.currentTarget, 18);
          shake();
          say();
        }}
      >
        <svg viewBox="0 0 34 46" aria-hidden="true">
          <rect
            x="1"
            y="1"
            width="32"
            height="44"
            rx="4"
            fill="#e02b2f"
            stroke="#ffd43b"
            strokeWidth="1.5"
          />
          <path
            d="M1.5 5Q17 21 32.5 5"
            fill="none"
            stroke="#ffd43b"
            strokeWidth="1.5"
          />
          <circle cx="17" cy="27" r="8" fill="#ffd43b" />
          <path d="M17 21.5l5.5 5.5-5.5 5.5-5.5-5.5z" fill="#c9252b" />
        </svg>
      </Key>
    </>
  );
}

const STUDY = [..."УЧИТЬСЯ"];

/** CCCP: pennants that turn over and a Sputnik that takes off. */
function Pennants({ lang, say }) {
  const [turned, setTurned] = useState([]);
  const flight = useRef(null);

  return (
    <>
      <Garland loops={3} pieces={STUDY.length} sag={11}>
        {(loop, i, style) => {
          const id = `${loop}-${i}`;
          const front = loop === 1 ? STUDY[i] : "★";
          return (
            <i
              key={id}
              className="ornament-pennant"
              data-turned={turned.includes(id) || undefined}
              style={style}
              onPointerEnter={(e) => swing(e.currentTarget, 9)}
              onClick={() => setTurned(toggled(turned, id))}
            >
              <span>
                <b>{front}</b>
                <b>{loop === 1 ? "★" : STUDY[i]}</b>
              </span>
            </i>
          );
        }}
      </Garland>
      <Key
        className="ornament-sputnik"
        label={pick(lang, "Phóng vệ tinh Sputnik", "Запустить спутник")}
        onClick={(e) => {
          if (flight.current?.playState === "running") return;
          say();
          flight.current = play(
            e.currentTarget,
            [
              { transform: "none", opacity: 1 },
              { transform: "translate(8px, 14px) rotate(6deg)", offset: 0.1 },
              {
                transform: "translate(-62vw, -34vh) rotate(-14deg) scale(0.5)",
                opacity: 1,
                offset: 0.52,
              },
              {
                transform: "translate(-80vw, -44vh) scale(0.4)",
                opacity: 0,
                offset: 0.6,
              },
              {
                transform: "translate(24vw, 16vh) scale(0.5)",
                opacity: 0,
                offset: 0.61,
              },
              { opacity: 1, offset: 0.7 },
              { transform: "none", opacity: 1 },
            ],
            { duration: 3800, easing: "ease-in-out" },
          );
        }}
      >
        <svg viewBox="0 0 64 56" aria-hidden="true">
          <defs>
            <radialGradient id="ornament-metal" cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.5" stopColor="#d5d9df" />
              <stop offset="1" stopColor="#7d8694" />
            </radialGradient>
          </defs>
          <path
            d="M27 14L62 19M29 19L61 32M28 25L56 45M24 29L46 54"
            className="ornament-antenna"
          />
          <circle cx="19" cy="19" r="13" fill="url(#ornament-metal)" />
          <path d="M10.5 28.5Q22 24 28.5 10.5" className="ornament-seam" />
          <path
            d="M12.5 13.5l1.5 3 3.3.4-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.4z"
            fill="#cf2a22"
          />
        </svg>
      </Key>
    </>
  );
}

/** New Year: twinkling star garland and a midnight countdown star button. */
function NewYearStars({ lang, say }) {
  const [off, setOff] = useState([]);
  const starColors = ["#ffe58f", "#7cb3ff", "#ffae66", "#ffffff", "#ffd666"];
  return (
    <>
      <Garland loops={5} pieces={5} sag={13}>
        {(loop, i, style) => {
          const id = loop * 5 + i;
          return (
            <i
              key={id}
              className="ornament-bulb"
              data-off={off.includes(id) || undefined}
              style={{ ...style, "--i": id, "--color": starColors[id % 5] }}
              onPointerEnter={(e) => swing(e.currentTarget, 14)}
              onClick={() => setOff(toggled(off, id))}
            />
          );
        }}
      </Garland>
      <Key
        className="ornament-cord"
        label={pick(lang, "Bắn pháo hoa năm mới", "Запустить новогодний салют")}
        onClick={(e) => {
          play(
            e.currentTarget,
            [
              { scale: 1 },
              { scale: 1.38, rotate: "24deg", offset: 0.4 },
              { scale: 1, rotate: "0deg" },
            ],
            { duration: 520, easing: "ease-out" },
          );
          setOff([]);
          say();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 1l3.1 7.3 7.9.7-6 5.2 1.8 7.8L12 17.9 5.2 22 7 14.2 1 9l7.9-.7z" />
        </svg>
      </Key>
    </>
  );
}

/** Mid-Autumn: glowing star lanterns that swing on touch. */
function MidAutumnLanterns({ lang, say }) {
  const [dimmed, setDimmed] = useState([]);
  return (
    <>
      <Garland loops={4} pieces={3} sag={15}>
        {(loop, i, style) => {
          const id = loop * 3 + i;
          return (
            <i
              key={id}
              className="ornament-bulb"
              data-off={dimmed.includes(id) || undefined}
              style={{
                ...style,
                "--i": id,
                "--color": i % 2 === 0 ? "#ffcf5c" : "#ff6b4a",
              }}
              onPointerEnter={(e) => swing(e.currentTarget, 18)}
              onClick={() => setDimmed(toggled(dimmed, id))}
            />
          );
        }}
      </Garland>
      <Key
        className="ornament-cord"
        label={pick(lang, "Thắp sáng đèn ông sao", "Зажечь фонарики")}
        onClick={(e) => {
          swing(e.currentTarget, 22);
          setDimmed([]);
          say();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#e63e2e"
            stroke="#ffd43b"
            strokeWidth="1.2"
            d="M12 2l2.9 7 7.6.6-5.8 4.9 1.8 7.5L12 18l-6.5 4 1.8-7.5-5.8-4.9 7.6-.6z"
          />
        </svg>
      </Key>
    </>
  );
}

const ORNAMENTS = {
  christmas: [Lights, "Ёлочка, гори!", "Cây thông ơi, sáng lên!"],
  halloween: [Webs, "Бу!", "Hù!"],
  tet: [PeachBranch, "С Новым годом!", "Chúc mừng năm mới!"],
  "red-gold": [Pennants, "Поехали!", "Lên đường nào!"],
  "new-year": [NewYearStars, "С Новым годом!", "Chúc mừng năm mới!"],
  "mid-autumn": [
    MidAutumnLanterns,
    "С праздником луны!",
    "Trung thu đoàn viên!",
  ],
};

/**
 * What hangs on the login card in each theme but the first, for the visitor to
 * play with. The pieces answer to the pointer only; the one button does the
 * main thing and says a few words in Russian. Put it after the form, so that
 * Tab reaches the fields first.
 */
export function LoginOrnament({ theme, lang }) {
  const [said, setSaid] = useState(0);
  if (!ORNAMENTS[theme]) return null;
  const [Ornament, russian, vietnamese] = ORNAMENTS[theme];
  return (
    <div className="login-ornament">
      <Ornament lang={lang} say={() => setSaid(said + 1)} />
      <span role="status">
        {said > 0 && (
          <span key={said} className="ornament-say">
            <b lang="ru">{russian}</b>
            {pick(lang, ` ${vietnamese}`, "")}
          </span>
        )}
      </span>
    </div>
  );
}
