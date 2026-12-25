"use client";

/**
 * Background artwork for the bottom CTA banner in XHCN 70s mode.
 */
export function BlogCtaArtwork({ isXhcn }) {
  if (!isXhcn) return null;
  return (
    <svg
      className="blog-cta-art"
      viewBox="0 0 220 170"
      fill="none"
      aria-hidden="true"
    >
      <polygon
        points="110,16 116,32 133,32 119,42 124,58 110,48 96,58 101,42 87,32 104,32"
        fill="#FFD24C"
      />
      <ellipse
        cx="110"
        cy="100"
        rx="78"
        ry="28"
        transform="rotate(-18 110 100)"
        stroke="#FFD24C"
        strokeWidth="2"
        strokeDasharray="6 4"
      />
      <path d="M110 56L122 158H98L110 56Z" stroke="#FFD24C" strokeWidth="2" />
      <text x="92" y="114" fill="#FFD24C" fontSize="34">
        ☭
      </text>
    </svg>
  );
}
