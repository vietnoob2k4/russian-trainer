"use client";

import { useId } from "react";

const DEG = Math.PI / 180;
const ptAt = (cx, cy, r, deg) => [
  Number((cx + r * Math.cos(deg * DEG)).toFixed(2)),
  Number((cy + r * Math.sin(deg * DEG)).toFixed(2)),
];

function PeachBlossom({ cx, cy, scale = 1, rot = 0, gradId }) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${scale})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path
            d="M 0 -1 C -2.8 -3.2 -3.1 -7.2 0 -8.4 C 3.1 -7.2 2.8 -3.2 0 -1 Z"
            fill={`url(#${gradId})`}
            stroke="#e14d7c"
            strokeWidth="0.4"
          />
          <line
            x1="0"
            y1="-1.5"
            x2="0"
            y2="-4.6"
            stroke="#be185d"
            strokeWidth="0.45"
            opacity="0.65"
          />
        </g>
      ))}
      <circle r="1.7" fill="#9d174d" />
      {[20, 92, 164, 236, 308].map((a) => {
        const [sx, sy] = ptAt(0, 0, 2.1, a);
        return <circle key={a} cx={sx} cy={sy} r="0.55" fill="#fde047" />;
      })}
    </g>
  );
}

function Leaf({
  cx,
  cy,
  rot = 0,
  scale = 1,
  fill = "#4ade80",
  stroke = "#15803d",
}) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${scale})`}>
      <path
        d="M 0 0 C 2.2 -2.6 4.8 -2.8 6.8 0 C 4.8 2.8 2.2 2.6 0 0 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="0.5"
      />
      <line
        x1="0.4"
        y1="0"
        x2="5.5"
        y2="0"
        stroke={stroke}
        strokeWidth="0.45"
      />
    </g>
  );
}

function PeachFrame({ uid }) {
  const petalGrad = `${uid}-peach-petal`;
  return (
    <>
      <defs>
        <radialGradient id={petalGrad} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fff0f6" />
          <stop offset="55%" stopColor="#ff9ebb" />
          <stop offset="100%" stopColor="#f45b8c" />
        </radialGradient>
      </defs>
      <circle
        cx="50"
        cy="50"
        r="36"
        fill="none"
        stroke="#f9a8d4"
        strokeWidth="1.4"
        opacity="0.85"
      />
      {/* Main gnarled cherry/peach branches wrapping the perimeter */}
      <path
        d="M 16 32 C 8 52 14 78 39 87 C 54 91 71 86 81 74"
        fill="none"
        stroke="#5c2e20"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M 16 32 C 8 52 14 78 39 87 C 54 91 71 86 81 74"
        fill="none"
        stroke="#8b4d38"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M 27 17 C 46 8 73 12 85 34 C 90 44 90 56 85 66"
        fill="none"
        stroke="#5c2e20"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M 27 17 C 46 8 73 12 85 34 C 90 44 90 56 85 66"
        fill="none"
        stroke="#8b4d38"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Small twigs */}
      <path
        d="M 12 52 Q 8 44 13 38 M 44 88 Q 52 93 60 89 M 68 14 Q 76 11 81 17"
        fill="none"
        stroke="#5c2e20"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Spring leaves */}
      <Leaf cx={21} cy={22} rot={-35} scale={1.05} />
      <Leaf cx={34} cy={14} rot={-15} scale={0.95} />
      <Leaf cx={79} cy={23} rot={40} scale={1} />
      <Leaf cx={87} cy={47} rot={85} scale={0.95} />
      <Leaf cx={69} cy={83} rot={145} scale={1.05} />
      <Leaf cx={22} cy={76} rot={-130} scale={1.05} />
      <Leaf cx={11} cy={48} rot={-95} scale={0.9} />

      {/* Blossoms wrapping around */}
      <PeachBlossom cx={17} cy={31} scale={0.95} rot={12} gradId={petalGrad} />
      <PeachBlossom cx={14} cy={61} scale={0.85} rot={42} gradId={petalGrad} />
      <PeachBlossom cx={34} cy={85} scale={1.05} rot={-18} gradId={petalGrad} />
      <PeachBlossom cx={61} cy={86} scale={0.9} rot={25} gradId={petalGrad} />
      <PeachBlossom cx={84} cy={67} scale={0.88} rot={-35} gradId={petalGrad} />
      <PeachBlossom cx={84} cy={33} scale={1} rot={18} gradId={petalGrad} />
      <PeachBlossom cx={54} cy={12} scale={1.02} rot={-10} gradId={petalGrad} />

      {/* Flower buds & drifting petals */}
      <circle
        cx="38"
        cy="12"
        r="2.2"
        fill="#ff7aa8"
        stroke="#be185d"
        strokeWidth="0.4"
      />
      <circle
        cx="72"
        cy="16"
        r="2"
        fill="#ff9ebb"
        stroke="#be185d"
        strokeWidth="0.4"
      />
      <circle
        cx="48"
        cy="90"
        r="1.9"
        fill="#ff7aa8"
        stroke="#be185d"
        strokeWidth="0.4"
      />
      <ellipse
        cx="9"
        cy="40"
        rx="2.1"
        ry="1.1"
        transform="rotate(-25 9 40)"
        fill="#ffb3cb"
      />
      <ellipse
        cx="91"
        cy="54"
        rx="2"
        ry="1"
        transform="rotate(35 91 54)"
        fill="#ffb3cb"
      />
    </>
  );
}

function LightsFrame({ uid }) {
  const colors = [
    "#ff4d4f",
    "#facc15",
    "#22c55e",
    "#38bdf8",
    "#f472b6",
    "#fb923c",
  ];
  const wireWave = [];
  const wireInner = [];
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const deg = (i / steps) * 360;
    const r1 = 37.8 + Math.sin(deg * 6 * DEG) * 2.1;
    const r2 = 38.2 - Math.sin(deg * 6 * DEG) * 2.1;
    const [x1, y1] = ptAt(50, 50, r1, deg);
    const [x2, y2] = ptAt(50, 50, r2, deg);
    wireWave.push(`${i === 0 ? "M" : "L"} ${x1} ${y1}`);
    wireInner.push(`${i === 0 ? "M" : "L"} ${x2} ${y2}`);
  }

  return (
    <>
      <defs>
        {colors.map((c, idx) => (
          <radialGradient
            key={c}
            id={`${uid}-bulb-${idx}`}
            cx="50%"
            cy="50%"
            r="50%"
          >
            <stop offset="0%" stopColor={c} stopOpacity="0.65" />
            <stop offset="100%" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      {/* Subtle dark backing ring */}
      <circle
        cx="50"
        cy="50"
        r="36"
        fill="none"
        stroke="#1e293b"
        strokeWidth="1.5"
        opacity="0.85"
      />
      {/* Intertwined dark green fairy-light cords */}
      <path
        d={`${wireInner.join(" ")} Z`}
        fill="none"
        stroke="#14532d"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d={`${wireWave.join(" ")} Z`}
        fill="none"
        stroke="#166534"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* 12 glowing bulbs wrapped around */}
      {Array.from({ length: 12 }, (_, i) => {
        const deg = i * 30 - 90;
        const cIdx = i % colors.length;
        const color = colors[cIdx];
        const rBase = i % 2 === 0 ? 40.5 : 41.5;
        const [bx, by] = ptAt(50, 50, rBase, deg);
        const tilt = deg + 90 + (i % 2 === 0 ? 14 : -14);
        return (
          <g key={i} transform={`translate(${bx} ${by}) rotate(${tilt})`}>
            {/* Glow halo */}
            <circle
              cx="0"
              cy="-2.2"
              r="6.8"
              fill={`url(#${uid}-bulb-${cIdx})`}
            />
            {/* Socket */}
            <rect
              x="-1.5"
              y="-0.6"
              width="3"
              height="2.2"
              rx="0.6"
              fill="#334155"
              stroke="#94a3b8"
              strokeWidth="0.35"
            />
            {/* Bulb glass */}
            <path
              d="M -1.8 -0.6 C -2.6 -3.1 -1.8 -5.8 0 -6.3 C 1.8 -5.8 2.6 -3.1 1.8 -0.6 Z"
              fill={color}
              stroke="#ffffff"
              strokeWidth="0.45"
            />
            {/* Specular highlight */}
            <ellipse
              cx="-0.6"
              cy="-3.3"
              rx="0.55"
              ry="1.1"
              fill="#ffffff"
              opacity="0.8"
            />
          </g>
        );
      })}
    </>
  );
}

function WebCorner({ startDeg, endDeg, spokes = 6, maxR = 48.5 }) {
  const angles = Array.from(
    { length: spokes },
    (_, i) => startDeg + (i / (spokes - 1)) * (endDeg - startDeg),
  );
  const rings = [37.5, 41, 44.5, maxR];
  return (
    <g fill="none" stroke="#e2e8f0" strokeLinecap="round">
      {angles.map((deg) => {
        const [x1, y1] = ptAt(50, 50, 35.6, deg);
        const [x2, y2] = ptAt(50, 50, maxR + 1.2, deg);
        return (
          <line
            key={deg}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            strokeWidth="0.8"
            opacity="0.85"
          />
        );
      })}
      {rings.map((r) => {
        const segments = angles.slice(0, -1).map((deg, idx) => {
          const nextDeg = angles[idx + 1];
          const [ax, ay] = ptAt(50, 50, r, deg);
          const [bx, by] = ptAt(50, 50, r, nextDeg);
          const [cx, cy] = ptAt(50, 50, r - 1.5, (deg + nextDeg) / 2);
          return `${idx === 0 ? `M ${ax} ${ay}` : ""} Q ${cx} ${cy} ${bx} ${by}`;
        });
        return (
          <path
            key={r}
            d={segments.join(" ")}
            strokeWidth="0.7"
            opacity="0.82"
          />
        );
      })}
    </g>
  );
}

function SpiderwebFrame() {
  return (
    <>
      {/* Eerie dark-violet shadow rim */}
      <circle
        cx="50"
        cy="50"
        r="36.2"
        fill="none"
        stroke="#1e1b4b"
        strokeWidth="2.8"
      />
      <circle
        cx="50"
        cy="50"
        r="35.9"
        fill="none"
        stroke="#a855f7"
        strokeWidth="0.9"
        opacity="0.75"
      />
      {/* Corner cobwebs wrapping around perimeter */}
      <WebCorner startDeg={172} endDeg={264} spokes={6} maxR={48.5} />
      <WebCorner startDeg={-5} endDeg={84} spokes={6} maxR={48} />
      <WebCorner startDeg={108} endDeg={152} spokes={4} maxR={45.5} />
      <WebCorner startDeg={285} endDeg={328} spokes={4} maxR={45} />

      {/* Hanging silk thread + Halloween spider on upper-right */}
      <line
        x1="82"
        y1="14"
        x2="82"
        y2="29"
        stroke="#e2e8f0"
        strokeWidth="0.75"
        opacity="0.88"
      />
      <g transform="translate(82 32)">
        {/* 8 spider legs */}
        <path
          d="M -2 -1 L -5.5 -4 L -7 -2 M -2.2 0.2 L -6 -0.8 L -7.5 1.5 M -2 1.2 L -5.5 2.8 L -6.5 5.2 M -1.2 2 L -3.5 5 L -4 7"
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
        <path
          d="M 2 -1 L 5.5 -4 L 7 -2 M 2.2 0.2 L 6 -0.8 L 7.5 1.5 M 2 1.2 L 5.5 2.8 L 6.5 5.2 M 1.2 2 L 3.5 5 L 4 7"
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
        {/* Abdomen & head */}
        <circle
          cx="0"
          cy="-1.5"
          r="2.7"
          fill="#0f172a"
          stroke="#c084fc"
          strokeWidth="0.45"
        />
        <circle
          cx="0"
          cy="2"
          r="1.7"
          fill="#0f172a"
          stroke="#c084fc"
          strokeWidth="0.4"
        />
        {/* Red mark & eyes */}
        <polygon points="0,-2.6 0.8,-1.3 0,-0.2 -0.8,-1.3" fill="#ef4444" />
        <circle cx="-0.6" cy="2.9" r="0.4" fill="#fb923c" />
        <circle cx="0.6" cy="2.9" r="0.4" fill="#fb923c" />
      </g>

      {/* Tiny secondary spider on lower-left */}
      <g transform="translate(17 69) rotate(-32) scale(0.68)">
        <path
          d="M -2 -1 L -5.5 -3.5 L -6.5 -1.5 M -2 1 L -5.5 2 L -6.2 4.5 M 2 -1 L 5.5 -3.5 L 6.5 -1.5 M 2 1 L 5.5 2 L 6.2 4.5"
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <circle cx="0" cy="-1.2" r="2.5" fill="#0f172a" />
        <circle cx="0" cy="1.8" r="1.5" fill="#0f172a" />
      </g>
    </>
  );
}

function HollyFrame() {
  const leafAngles = Array.from({ length: 12 }, (_, i) => i * 30 - 90);
  const berryAngles = [-60, 0, 60, 120, 180, 240];
  return (
    <>
      <circle
        cx="50"
        cy="50"
        r="37.5"
        fill="none"
        stroke="#14532d"
        strokeWidth="4.5"
      />
      <circle
        cx="50"
        cy="50"
        r="35.6"
        fill="none"
        stroke="#fde047"
        strokeWidth="1"
        opacity="0.85"
      />
      {/* Overlapping scalloped holly leaves */}
      {leafAngles.map((deg, idx) => {
        const [lx, ly] = ptAt(50, 50, 39.2, deg);
        const tangent = deg + 90;
        const fill = idx % 2 === 0 ? "#16a34a" : "#15803d";
        return (
          <g key={deg} transform={`translate(${lx} ${ly}) rotate(${tangent})`}>
            <path
              d="M -5.5 0 Q -3 -3.2 0 -2 Q 3 -3.2 5.5 0 Q 3 3.2 0 2 Q -3 3.2 -5.5 0 Z"
              fill={fill}
              stroke="#052e16"
              strokeWidth="0.55"
            />
            <line
              x1="-4"
              y1="0"
              x2="4"
              y2="0"
              stroke="#bbf7d0"
              strokeWidth="0.45"
              opacity="0.6"
            />
          </g>
        );
      })}
      {/* Red holly berry clusters */}
      {berryAngles.map((deg) => {
        const [bx, by] = ptAt(50, 50, 40.5, deg);
        return (
          <g key={deg} transform={`translate(${bx} ${by})`}>
            <circle
              cx="-1.5"
              cy="0.8"
              r="1.7"
              fill="#dc2626"
              stroke="#7f1d1d"
              strokeWidth="0.35"
            />
            <circle
              cx="1.5"
              cy="0.8"
              r="1.7"
              fill="#ef4444"
              stroke="#7f1d1d"
              strokeWidth="0.35"
            />
            <circle
              cx="0"
              cy="-1.2"
              r="1.8"
              fill="#dc2626"
              stroke="#7f1d1d"
              strokeWidth="0.35"
            />
            <circle cx="-0.4" cy="-1.7" r="0.5" fill="#fecaca" />
          </g>
        );
      })}
      {/* Top festive red bow */}
      <g transform="translate(50 11)">
        <path
          d="M 0 0 C -5 -5 -10 -4 -8 1 C -6 4 -2 2 0 0 Z M 0 0 C 5 -5 10 -4 8 1 C 6 4 2 2 0 0 Z"
          fill="#dc2626"
          stroke="#fde047"
          strokeWidth="0.7"
        />
        <path
          d="M -1.5 1 L -4 6 L -1 5 Z M 1.5 1 L 4 6 L 1 5 Z"
          fill="#b91c1c"
        />
        <circle r="2.1" fill="#facc15" stroke="#991b1b" strokeWidth="0.5" />
      </g>
    </>
  );
}

function GoldLaurelFrame({ uid }) {
  const gradId = `${uid}-gold-leaf`;
  const sideLeaves = Array.from({ length: 8 }, (_, i) => 112 + i * 21);
  return (
    <>
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <circle
        cx="50"
        cy="50"
        r="36"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="2.2"
      />
      {/* Left & Right symmetrical laurel stems */}
      <path
        d="M 50 88 C 24 86 11 66 12 46 C 13 26 26 14 43 12"
        fill="none"
        stroke="#b45309"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M 50 88 C 76 86 89 66 88 46 C 87 26 74 14 57 12"
        fill="none"
        stroke="#b45309"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {sideLeaves.map((deg) => {
        const [lx, ly] = ptAt(50, 50, 40.2, deg);
        const [rx, ry] = ptAt(50, 50, 40.2, 180 - deg);
        return (
          <g key={deg}>
            <Leaf
              cx={lx}
              cy={ly}
              rot={deg + 72}
              scale={0.95}
              fill={`url(#${gradId})`}
              stroke="#92400e"
            />
            <Leaf
              cx={rx}
              cy={ry}
              rot={180 - deg - 72 + 180}
              scale={0.95}
              fill={`url(#${gradId})`}
              stroke="#92400e"
            />
          </g>
        );
      })}
      {/* Top golden star crest */}
      <g transform="translate(50 10.5)">
        <polygon
          points="0,-5.5 1.5,-1.7 5.5,-1.3 2.4,1.3 3.4,5.2 0,3.1 -3.4,5.2 -2.4,1.3 -5.5,-1.3 -1.5,-1.7"
          fill={`url(#${gradId})`}
          stroke="#92400e"
          strokeWidth="0.6"
        />
      </g>
      {/* Bottom ribbon clasp */}
      <rect
        x="45"
        y="85.5"
        width="10"
        height="4.2"
        rx="2"
        fill={`url(#${gradId})`}
        stroke="#92400e"
        strokeWidth="0.55"
      />
    </>
  );
}

function Snowflake({ cx, cy, scale = 1 }) {
  return (
    <g
      transform={`translate(${cx} ${cy}) scale(${scale})`}
      stroke="#e0f2fe"
      strokeWidth="1.2"
      strokeLinecap="round"
    >
      {[0, 60, 120].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <line x1="0" y1="-5" x2="0" y2="5" />
          <path
            d="M -1.5 -3 L 0 -1.7 L 1.5 -3 M -1.5 3 L 0 1.7 L 1.5 3"
            fill="none"
          />
        </g>
      ))}
      <circle r="1" fill="#ffffff" stroke="none" />
    </g>
  );
}

function FrostFrame({ uid }) {
  const gradId = `${uid}-frost-rim`;
  const shardAngles = [15, 75, 105, 165, 195, 255, 285, 345];
  return (
    <>
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="50%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <circle
        cx="50"
        cy="50"
        r="36.5"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="2.8"
      />
      {/* Ice crystal spikes */}
      {shardAngles.map((deg) => {
        const [sx, sy] = ptAt(50, 50, 38.5, deg);
        return (
          <g key={deg} transform={`translate(${sx} ${sy}) rotate(${deg + 90})`}>
            <polygon
              points="0,-5.5 2.4,0 -2.4,0"
              fill="#bae6fd"
              stroke="#0369a1"
              strokeWidth="0.45"
              opacity="0.92"
            />
          </g>
        );
      })}
      {/* Snowflakes at 4 corners */}
      <Snowflake cx={22} cy={22} scale={1} />
      <Snowflake cx={78} cy={22} scale={0.95} />
      <Snowflake cx={22} cy={78} scale={0.95} />
      <Snowflake cx={78} cy={78} scale={1} />
      {/* Cardinal ice diamonds */}
      {[0, 90, 180, 270].map((deg) => {
        const [dx, dy] = ptAt(50, 50, 39.2, deg);
        return (
          <polygon
            key={deg}
            points="0,-3 2.1,0 0,3 -2.1,0"
            transform={`translate(${dx} ${dy}) rotate(${deg + 90})`}
            fill="#f0f9ff"
            stroke="#0284c7"
            strokeWidth="0.5"
          />
        );
      })}
    </>
  );
}

function SovietFrame({ uid }) {
  const goldGrad = `${uid}-sov-gold`;
  const grainAngles = Array.from({ length: 8 }, (_, i) => 112 + i * 21);
  return (
    <>
      <defs>
        <linearGradient id={goldGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <circle
        cx="50"
        cy="50"
        r="36"
        fill="none"
        stroke="#c81e2c"
        strokeWidth="2.2"
      />
      <circle
        cx="50"
        cy="50"
        r="37.4"
        fill="none"
        stroke={`url(#${goldGrad})`}
        strokeWidth="1"
      />
      {/* Wheat stalks on left & right */}
      <path
        d="M 50 88 C 23 86 11 66 12 46 C 13 27 25 15 41 12"
        fill="none"
        stroke="#d97706"
        strokeWidth="1.4"
      />
      <path
        d="M 50 88 C 77 86 89 66 88 46 C 87 27 75 15 59 12"
        fill="none"
        stroke="#d97706"
        strokeWidth="1.4"
      />
      {grainAngles.map((deg) => {
        const [lx, ly] = ptAt(50, 50, 40.5, deg);
        const [rx, ry] = ptAt(50, 50, 40.5, 180 - deg);
        return (
          <g key={deg}>
            <ellipse
              cx={lx}
              cy={ly}
              rx="3"
              ry="1.5"
              transform={`rotate(${deg + 65} ${lx} ${ly})`}
              fill={`url(#${goldGrad})`}
              stroke="#92400e"
              strokeWidth="0.4"
            />
            <ellipse
              cx={rx}
              cy={ry}
              rx="3"
              ry="1.5"
              transform={`rotate(${180 - deg - 65} ${rx} ${ry})`}
              fill={`url(#${goldGrad})`}
              stroke="#92400e"
              strokeWidth="0.4"
            />
          </g>
        );
      })}
      {/* Red ribbon wrap at bottom */}
      <path
        d="M 33 84 Q 50 91 67 84 L 64 90 Q 50 96 36 90 Z"
        fill="#c81e2c"
        stroke="#ffd34d"
        strokeWidth="0.7"
      />
      {/* Red & Gold 5-point Star at top */}
      <g transform="translate(50 11)">
        <polygon
          points="0,-6.5 1.8,-2 6.5,-1.6 2.9,1.5 4,6.1 0,3.5 -4,6.1 -2.9,1.5 -6.5,-1.6 -1.8,-2"
          fill="#dc2626"
          stroke="#ffd34d"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </g>
    </>
  );
}

/** Detailed decorative SVG frame wrapping the circular avatar. */
export function AvatarFrameArt({ frame }) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!frame || frame === "none") return null;

  return (
    <svg
      viewBox="0 0 100 100"
      className={`avatar-frame-svg is-${frame}`}
      aria-hidden="true"
    >
      {frame === "peach" && <PeachFrame uid={uid} />}
      {frame === "lights" && <LightsFrame uid={uid} />}
      {frame === "spiderweb" && <SpiderwebFrame />}
      {frame === "holly" && <HollyFrame />}
      {frame === "gold" && <GoldLaurelFrame uid={uid} />}
      {frame === "frost" && <FrostFrame uid={uid} />}
      {frame === "soviet" && <SovietFrame uid={uid} />}
    </svg>
  );
}
