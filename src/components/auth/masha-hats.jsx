/** A small five-petal flower. */
function Flower({ x, y, r, petal, heart }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r})`}>
      {[0, 72, 144, 216, 288].map((turn) => (
        <ellipse
          key={turn}
          cy="-0.62"
          rx="0.42"
          ry="0.52"
          transform={`rotate(${turn})`}
          fill={petal}
        />
      ))}
      <circle r="0.32" fill={heart} />
    </g>
  );
}

/**
 * What Masha wears on her head in every theme. The `auth-*` classes show the
 * one of the theme in use, as they do for the pictures of the login page.
 */
export function MashaHats() {
  return (
    <>
      <g className="auth-default">
        <path
          d="M62 78C67 64 78 55 90 52"
          fill="none"
          stroke="#fff"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.2"
        />
        <Flower x={103} y={56} r={9} petal="#fff3dc" heart="#f2b632" />
        <Flower x={60} y={86} r={8} petal="#fff3dc" heart="#f2b632" />
        <Flower x={146} y={86} r={8} petal="#fff3dc" heart="#f2b632" />
      </g>

      {/* A Soviet peaked cap with a red star. */}
      <g className="auth-social">
        <defs>
          <linearGradient id="masha-cap" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0" stopColor="#959c5b" />
            <stop offset="0.45" stopColor="#6d7540" />
            <stop offset="1" stopColor="#434a25" />
          </linearGradient>
        </defs>
        <path
          d="M57 55C41 49 36 35 49 27C64 15 84 8 103 8C122 8 142 15 157 27C170 35 165 49 149 55Q103 66 57 55Z"
          fill="url(#masha-cap)"
        />
        <path
          d="M54 31C66 20 82 14 98 13"
          fill="none"
          stroke="#c3c98c"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M41.500 36C40 45 47 52 57 55Q103 66 149 55C159 52 166 45 164.500 36"
          fill="none"
          stroke="#d32a37"
          strokeWidth="1.8"
        />
        <path
          d="M57 54Q103 65 149 54L147.500 67Q103 79 58.500 67Z"
          fill="#c01c2a"
        />
        <path
          d="M59 67Q103 79 147 67C146 78 128 88 103 88C78 88 60 78 59 67Z"
          fill="#1d1a1c"
        />
        <path
          d="M70 77C80 82 92 84 103 84"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.4"
        />
        <path
          d="M58.500 67Q103 79 147.500 67"
          fill="none"
          stroke="#f5c842"
          strokeWidth="2.6"
        />
        <path
          d="M103 27L107.600 37.700L119.200 38.700L110.400 46.400L113 57.800L103 51.800L93 57.800L95.600 46.400L86.800 38.700L98.400 37.700Z"
          fill="#e01f2f"
          stroke="#f8cf4e"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      </g>

      {/* Father Frost's hat. */}
      <g className="auth-christmas">
        <path
          d="M53 76C52 42 78 14 112 12C144 11 164 32 174 62C168 72 160 77 153 80Z"
          fill="#d42a3a"
        />
        <path
          d="M118 14C142 22 152 44 153 72L153 76H140C142 50 134 28 118 14Z"
          fill="#9d1626"
          opacity="0.55"
        />
        <path
          d="M64 56C68 40 80 27 96 21"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.25"
        />
        <circle cx="172" cy="66" r="10.500" fill="#fff" />
        <path
          d="M165 73A10.500 10.500 0 0 0 182 69"
          fill="none"
          stroke="#cfe0dd"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <rect x="45" y="68" width="116" height="18" rx="9" fill="#fff" />
        <path
          d="M54 82H152"
          stroke="#cfe0dd"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="9 7"
        />
      </g>

      {/* A Vietnamese leaf hat with apricot and peach blossoms. */}
      <g className="auth-tet">
        <defs>
          <linearGradient id="masha-leaf" x1="0" y1="0" x2="1" y2="0.5">
            <stop offset="0" stopColor="#f8e3ac" />
            <stop offset="0.55" stopColor="#e6c178" />
            <stop offset="1" stopColor="#c2914a" />
          </linearGradient>
        </defs>
        <path
          d="M103 4C106 4 108 6 111 9L176 69C181 75 177 78 170 80C130 89 76 89 36 80C29 78 25 75 30 69L95 9C98 6 100 4 103 4Z"
          fill="url(#masha-leaf)"
        />
        <path
          d="M83 21Q103 27 123 21M68 35Q103 44 138 35M53 49Q103 61 153 49M40 62Q103 77 166 62"
          fill="none"
          stroke="#a97a35"
          strokeWidth="1.500"
          opacity="0.6"
        />
        <Flower x={136} y={62} r={11} petal="#ffc928" heart="#d9730f" />
        <Flower x={119} y={70} r={7.5} petal="#f79ab4" heart="#c93a63" />
        <Flower x={153} y={72} r={7.5} petal="#f79ab4" heart="#c93a63" />
      </g>

      {/* A witch's hat. */}
      <g className="auth-halloween">
        <defs>
          <linearGradient id="masha-witch" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0" stopColor="#7a48b8" />
            <stop offset="1" stopColor="#331457" />
          </linearGradient>
        </defs>
        <ellipse
          cx="103"
          cy="75"
          rx="79"
          ry="12.500"
          fill="url(#masha-witch)"
          stroke="#a77fe0"
          strokeWidth="1.500"
        />
        <path
          d="M61 73C76 52 82 22 104 5C118 -4 137 1 142 14C131 11 124 17 126 29C129 47 138 60 145 73C122 81 84 81 61 73Z"
          fill="url(#masha-witch)"
          stroke="#a77fe0"
          strokeWidth="1.500"
        />
        <path
          d="M70 59C92 67 116 67 137 59L145 73C122 81 84 81 61 73Z"
          fill="#f58a1f"
        />
        <rect
          x="94"
          y="62"
          width="19"
          height="16"
          rx="3"
          fill="none"
          stroke="#ffe08a"
          strokeWidth="3.200"
        />
        <path
          d="M142 14Q151 20 150 30"
          fill="none"
          stroke="#ffd76a"
          strokeWidth="1.400"
        />
        <path
          d="M150 29L151.800 34.200L157 36L151.800 37.800L150 43L148.200 37.800L143 36L148.200 34.200Z"
          fill="#ffd76a"
        />
      </g>

      {/* New Year party cone hat with champagne-gold star. */}
      <g className="auth-new-year">
        <defs>
          <linearGradient id="masha-ny" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2e4ec2" />
            <stop offset="1" stopColor="#121e54" />
          </linearGradient>
        </defs>
        <path
          d="M62 72L103 10L144 72Q103 86 62 72Z"
          fill="url(#masha-ny)"
          stroke="#f5c84c"
          strokeWidth="2.4"
        />
        <path
          d="M72 56Q103 66 134 56M82 40Q103 48 124 40"
          fill="none"
          stroke="#ffd666"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />
        <rect x="56" y="68" width="94" height="12" rx="6" fill="#f5c84c" />
        <path
          d="M103 -4L106.5 5.2L116.5 6L109 12.6L111.3 22.4L103 17.2L94.7 22.4L97 12.6L89.5 6L99.5 5.2Z"
          fill="#ffe58f"
          stroke="#c98a09"
          strokeWidth="1.6"
        />
      </g>

      {/* Mid-Autumn white jade rabbit ears & golden star ribbon. */}
      <g className="auth-mid-autumn">
        <ellipse
          cx="78"
          cy="34"
          rx="12"
          ry="34"
          transform="rotate(-14 78 34)"
          fill="#fffaf0"
          stroke="#d9b98c"
          strokeWidth="2"
        />
        <ellipse
          cx="78"
          cy="34"
          rx="6"
          ry="22"
          transform="rotate(-14 78 34)"
          fill="#f8b4be"
        />
        <ellipse
          cx="128"
          cy="34"
          rx="12"
          ry="34"
          transform="rotate(14 128 34)"
          fill="#fffaf0"
          stroke="#d9b98c"
          strokeWidth="2"
        />
        <ellipse
          cx="128"
          cy="34"
          rx="6"
          ry="22"
          transform="rotate(14 128 34)"
          fill="#f8b4be"
        />
        <path
          d="M54 70Q103 54 152 70"
          fill="none"
          stroke="#e63e2e"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M103 44L107 53L117 54L109.5 60.5L111.7 70L103 65L94.3 70L96.5 60.5L89 54L99 53Z"
          fill="#ffe58f"
          stroke="#d97706"
          strokeWidth="1.6"
        />
      </g>
    </>
  );
}
