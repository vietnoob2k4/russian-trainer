/* The pictures of the menu groups: one set of the same ten names per theme. */
function PlainIcon({ name }) {
  switch (name) {
    case "chart":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </svg>
      );
    case "users":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "shield":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "exercises":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case "blog":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
        </svg>
      );
    case "book":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "message":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "globe":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
    case "sliders":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
  }
}

const sets = {
  // Soviet posters: stars, sputnik, ushanka, order, newspaper.
  "red-gold": {
    chart: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M4 21v-6h4v6zM10 21V11h4v10zM16 21V8h4v13z"
        />
        <path
          fill="currentColor"
          stroke="none"
          d="M18 .8l1 2.2 2.4.2-1.8 1.6.5 2.4L18 6l-2.1 1.2.5-2.4L14.6 3.2 17 3z"
        />
        <path d="M3 11l5-4 4 1" />
      </>
    ),
    users: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M5 10V7a7 5 0 0 1 14 0v3z"
        />
        <path d="M4 9v6a2 2 0 0 0 3 0v-5h10v5a2 2 0 0 0 3 0V9M7 13a5 6 0 0 0 10 0M10 14h.01M14 14h.01" />
        <path
          fill="currentColor"
          stroke="none"
          d="M12 4l.8 1.7 1.9.2-1.4 1.3.4 1.9L12 8.2l-1.7.9.4-1.9-1.4-1.3 1.9-.2z"
        />
      </>
    ),
    shield: (
      <>
        <path fill="currentColor" fillOpacity="0.3" d="M7 2h10l-2 7H9z" />
        <path d="M7 2l2 7M17 2l-2 7M12 2v7" />
        <path
          fill="currentColor"
          stroke="none"
          d="M12 9l2 4.3 4.7.5-3.5 3.2 1 4.6L12 19.2l-4.2 2.4 1-4.6-3.5-3.2 4.7-.5z"
        />
      </>
    ),
    exercises: (
      <>
        <rect
          fill="currentColor"
          fillOpacity="0.3"
          x="3"
          y="3"
          width="18"
          height="18"
          rx="2"
        />
        <path d="M3 9h18M3 15h18M8 7v4M11 7v4M16 7v4M7 13v4M13 13v4M16 13v4" />
      </>
    ),
    blog: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M3 4h14v16H5a2 2 0 0 1-2-2z"
        />
        <path d="M17 8h4v10a2 2 0 0 1-4 0M6 15h8M6 18h5M10 11h4M10 8h4" />
        <path
          fill="currentColor"
          stroke="none"
          d="M7.5 6.5l.9 1.8 2 .2-1.5 1.4.4 2-1.8-1-1.8 1 .4-2L4.7 8.5l2-.2z"
        />
      </>
    ),
    book: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1z"
        />
        <path d="M12 6v14" />
        <path
          fill="currentColor"
          stroke="none"
          d="M17 8l.8 1.7 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z"
        />
      </>
    ),
    message: (
      <>
        <path fill="currentColor" fillOpacity="0.3" d="M5 12h14l2 9H3z" />
        <path d="M2 9c0-6 20-6 20 0v2h-5V8.5H7V11H2z" />
        <circle cx="12" cy="16.5" r="2.5" />
      </>
    ),
    globe: (
      <>
        <circle fill="currentColor" fillOpacity="0.3" cx="8" cy="8" r="5" />
        <path d="M12 11l9 5M11 12l5 9M12.5 9.5L22 11M9.5 12.5L11 22" />
        <path d="M5.5 6.5A3 3 0 0 1 8 5" />
      </>
    ),
    sliders: (
      <>
        <circle fill="currentColor" fillOpacity="0.3" cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M19 5l-2.8 2.8M7.8 16.2L5 19" />
      </>
    ),
    layers: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M2 21V12l6-4v4l6-4v13z"
        />
        <path d="M14 21h8L20 5h-3l-1 16M5 16h2M10 16h1M17 2c1-1 2 1 4 0" />
      </>
    ),
  },
  // A winter market: tree, snowman, gift, bell, snow globe.
  christmas: {
    chart: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M12 3l5 6h-3l4 5h-3l4 5H5l4-5H6l4-5H7z"
        />
        <path d="M12 19v3" />
        <path
          fill="currentColor"
          stroke="none"
          d="M12 .5l.9 1.7 1.9.3-1.4 1.3.3 1.9L12 4.8l-1.7.9.3-1.9L9.2 2.5l1.9-.3z"
        />
      </>
    ),
    users: (
      <>
        <circle fill="currentColor" fillOpacity="0.3" cx="12" cy="17" r="5.5" />
        <circle cx="12" cy="8.5" r="3.5" />
        <path fill="currentColor" stroke="none" d="M8 5.5h8V4h-2V1h-4v3H8z" />
        <path d="M6.5 15L2 12M17.5 15l4.5-3M12 16h.01M12 19h.01M11 8h.01M13.3 8h.01" />
      </>
    ),
    shield: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M8 22V8a4.5 4.5 0 0 1 9 0v1.5h-3.5V8a1 1 0 0 0-2 0v14z"
        />
        <path d="M8 13l3.5-3M8 18l3.5-3M9 5.5L12 7M14 3.8L13 7" />
      </>
    ),
    exercises: (
      <>
        <path fill="currentColor" fillOpacity="0.3" d="M4 12h16v9H4z" />
        <path d="M2.5 8h19v4h-19zM12 8v13M12 8C8 8 6 6.5 7 4.5S11 4 12 8c1-4 4-5.5 5-3.5S16 8 12 8z" />
      </>
    ),
    blog: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M8 6v8l-4 3a3 3 0 0 0 4 4.5l7-5V6z"
        />
        <path d="M7 2h9v4H7zM11 19l-1.5-3M15 13h-3" />
      </>
    ),
    book: (
      <>
        <path fill="currentColor" fillOpacity="0.3" d="M5 3h14v18H5z" />
        <path d="M8 3v18" />
        <path
          fill="currentColor"
          stroke="none"
          d="M13.5 7l1.3 2.8 3 .3-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.3z"
        />
      </>
    ),
    message: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M5 18c2-2 2-4 2-8a5 5 0 0 1 10 0c0 4 0 6 2 8z"
        />
        <path d="M12 5V3M10 21a2 2 0 0 0 4 0M7 14h10" />
        <path
          fill="currentColor"
          stroke="none"
          d="M12 3C10 .5 7 1 7 2.5S10 4.5 12 3c2-2.5 5-2 5-.5S14 4.5 12 3z"
        />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="10" r="8" />
        <path fill="currentColor" fillOpacity="0.3" d="M5 17h14l2 5H3z" />
        <path
          fill="currentColor"
          stroke="none"
          d="M12 5l3.5 5h-2l2.5 4H8l2.5-4h-2z"
        />
        <path d="M7 8h.01M17 8h.01M16 12.5h.01" />
      </>
    ),
    sliders: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M7 17V8a4.5 4.5 0 0 1 9 0v3c1-2 4-2 4 .5 0 2-2 3.5-4 5.5z"
        />
        <path d="M6 17h11v4.5H6zM11.5 7v5M9.5 8.3l4 2.4M13.5 8.3l-4 2.4" />
      </>
    ),
    layers: (
      <>
        <path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.5 10.3L7 9.2 6.2 5.6M20.5 13.7L17 14.8l.8 3.6M20.5 10.3L17 9.2l.8-3.6M3.5 13.7L7 14.8l-.8 3.6" />
      </>
    ),
  },
  // Vietnamese New Year: bamboo, nón lá, bánh chưng, lantern, mai.
  tet: {
    chart: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M3 22v-9h4v9zM10 22V8h4v14zM17 22V4h4v18z"
        />
        <path d="M3 17h4M10 13h4M10 18h4M17 9h4M17 15h4M12 8c0-3-2-4-4-4 0 2 1.5 4 4 4zM19 4c0-2 1.5-3 3-3" />
      </>
    ),
    users: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M12 2L2 11c5 2.5 15 2.5 20 0z"
        />
        <path d="M7.5 12.5V14a4.5 4.5 0 0 0 9 0v-1.5M4 22c0-3 4-4 8-4s8 1 8 4M10.5 14h.01M13.5 14h.01" />
      </>
    ),
    shield: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M5 6h14v13c-3 0-4 1.5-7 3-3-1.5-4-3-7-3z"
        />
        <path d="M3 6h18M7 6V3h10v3M8 10h8M12 10v7M9 14h6" />
      </>
    ),
    exercises: (
      <>
        <rect
          fill="currentColor"
          fillOpacity="0.3"
          x="3"
          y="3"
          width="18"
          height="18"
          rx="2.5"
        />
        <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
      </>
    ),
    blog: (
      <>
        <path fill="currentColor" fillOpacity="0.3" d="M6 5h12v14H6z" />
        <path d="M4 3h16v3H4zM4 18h16v3H4zM10 9h4M12 9v6M9.5 12h5" />
      </>
    ),
    book: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M12 14c-3 0-4 2-4 4s2 2 4 4c2-2 4-2 4-4s-1-4-4-4z"
        />
        <path d="M10 14V4a2 2 0 0 1 4 0v10M10 10h4M12 2V1" />
      </>
    ),
    message: (
      <>
        <ellipse
          fill="currentColor"
          fillOpacity="0.3"
          cx="12"
          cy="11"
          rx="8.5"
          ry="6"
        />
        <path d="M12 1v2M9 5V3h6v2M9 17v2h6v-2M12 5v12M12 5C7.5 7 7.5 15 12 17M12 5c4.5 2 4.5 10 0 12M10 19v3M14 19v3" />
      </>
    ),
    globe: (
      <>
        <ellipse
          fill="currentColor"
          fillOpacity="0.3"
          cx="12"
          cy="6.3"
          rx="3.2"
          ry="4.2"
          transform="rotate(0 12 12)"
        />
        <ellipse
          fill="currentColor"
          fillOpacity="0.3"
          cx="12"
          cy="6.3"
          rx="3.2"
          ry="4.2"
          transform="rotate(72 12 12)"
        />
        <ellipse
          fill="currentColor"
          fillOpacity="0.3"
          cx="12"
          cy="6.3"
          rx="3.2"
          ry="4.2"
          transform="rotate(144 12 12)"
        />
        <ellipse
          fill="currentColor"
          fillOpacity="0.3"
          cx="12"
          cy="6.3"
          rx="3.2"
          ry="4.2"
          transform="rotate(216 12 12)"
        />
        <ellipse
          fill="currentColor"
          fillOpacity="0.3"
          cx="12"
          cy="6.3"
          rx="3.2"
          ry="4.2"
          transform="rotate(288 12 12)"
        />
        <circle fill="currentColor" stroke="none" cx="12" cy="12" r="2" />
      </>
    ),
    sliders: (
      <>
        <path fill="currentColor" fillOpacity="0.3" d="M5 2h14v20H5z" />
        <path d="M5 5c3 5 11 5 14 0" />
        <circle fill="currentColor" stroke="none" cx="12" cy="9.5" r="2.2" />
        <path d="M9 15h6M10 18h4" />
      </>
    ),
    layers: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M12 20L2 10C7 3 17 3 22 10z"
        />
        <path d="M12 20L7 6M12 20l5-14M12 20V5M12 20v2" />
      </>
    ),
  },
  // A night of pumpkins: candles, ghost, witch hat, spell book, bat, web.
  halloween: {
    chart: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M3 21v-5h4v5zM10 21V12h4v9zM17 21V8h4v13z"
        />
        <path d="M2 21h20M5 16v-1M12 12v-1M19 8V7" />
        <path
          fill="currentColor"
          stroke="none"
          d="M5 10.2c1.5 1.7 1.9 2.5 1.9 3.3a1.9 1.9 0 0 1-3.8 0c0-.8.4-1.6 1.9-3.3zM12 6.2c1.5 1.7 1.9 2.5 1.9 3.3a1.9 1.9 0 0 1-3.8 0c0-.8.4-1.6 1.9-3.3zM19 2.2c1.5 1.7 1.9 2.5 1.9 3.3a1.9 1.9 0 0 1-3.8 0c0-.8.4-1.6 1.9-3.3z"
        />
      </>
    ),
    users: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M5 21V10a7 7 0 0 1 14 0v11l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2z"
        />
        <path d="M5 13l-2.5-1.5M19 13l2.5-1.5M10.5 14.5a1.8 1.8 0 0 0 3 0" />
        <path
          fill="currentColor"
          stroke="none"
          d="M9.6 8.4c.7 0 1.2.7 1.2 1.6s-.5 1.6-1.2 1.6-1.2-.7-1.2-1.6.5-1.6 1.2-1.6zM14.4 8.4c.7 0 1.2.7 1.2 1.6s-.5 1.6-1.2 1.6-1.2-.7-1.2-1.6.5-1.6 1.2-1.6z"
        />
      </>
    ),
    shield: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M6 17.5L10.2 5.8C11 3.6 13.5 2 17 3c-2 .6-2.6 1.6-2 3.6L18 17.5c-3.4 1.3-8.6 1.3-12 0z"
        />
        <path d="M6 17c-2.6.4-4 1.1-4 2 0 1.5 4.5 2.5 10 2.5s10-1 10-2.5c0-.9-1.4-1.6-4-2M7.2 14c3 1 6.6 1 9.8 0" />
        <path fill="currentColor" stroke="none" d="M10.5 13.2h3.2v3.3h-3.2z" />
      </>
    ),
    exercises: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M12 7.5c4-2.5 9.5-.5 9.5 6S17 22 12 21c-5 1-9.5-1-9.5-7.5s5.5-8.5 9.5-6z"
        />
        <path d="M12 7.5c0-2.5.8-4 3-4.5M7 16.5l1.7 1.3 1.6-1.3 1.7 1.3 1.7-1.3 1.6 1.3 1.7-1.3" />
        <path
          fill="currentColor"
          stroke="none"
          d="M8.5 10l2 3.3h-4zM15.5 10l2 3.3h-4z"
        />
      </>
    ),
    blog: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M6 3h11v13H8v3a2 2 0 0 1-4 0V5a2 2 0 0 1 2-2z"
        />
        <path d="M8 16h13v3a2 2 0 0 1-2 2H6M17 7V5a2 2 0 0 1 4 0v2zM7.5 12.5h3" />
        <path
          fill="currentColor"
          stroke="none"
          d="M12.6 5.5a3.6 3.6 0 1 0 2.4 5.2 3 3 0 0 1-2.4-5.2z"
        />
      </>
    ),
    book: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z"
        />
        <path d="M7.5 3v18M19 10h2v4h-2M16.5 5.5h.01M16.5 18.5h.01M10.5 5.5h.01M10.5 18.5h.01" />
        <path
          fill="currentColor"
          stroke="none"
          d="M14.4 8a4.2 4.2 0 1 0 2.7 6.2A3.6 3.6 0 0 1 14.4 8z"
        />
      </>
    ),
    message: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M12 9l-1.8-2.5L9 9.5C7.5 9 6.5 7.5 6 5.5 3.5 7 1.7 10 1.5 14c1.4-1 2.8-1 4 .2 1.4-1.2 2.8-1 3.7.5L12 19l2.8-4.3c.9-1.5 2.3-1.7 3.7-.5 1.2-1.2 2.6-1.2 4-.2-.2-4-2-7-4.5-8.5-.5 2-1.5 3.5-3 4l-1.2-3z"
        />
        <path d="M10.7 11.5h.01M13.3 11.5h.01" />
      </>
    ),
    globe: (
      <>
        <circle fill="currentColor" fillOpacity="0.3" cx="12" cy="10" r="8" />
        <path d="M7 17l-2 4.5h14L17 17M6.8 9.5A5.3 5.3 0 0 1 11 5" />
        <path
          fill="currentColor"
          stroke="none"
          d="M14 7.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"
        />
      </>
    ),
    sliders: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.3"
          d="M4 11h16c1.5 5-1 9.5-4.5 9.5h-7C5 20.5 2.5 16 4 11z"
        />
        <path d="M3 11h18M7 20.5L6 22.5M17 20.5l1 2M7.5 15.5c.3 1 .8 1.7 1.5 2.2" />
        <circle cx="9" cy="6.5" r="1.8" />
        <circle cx="14.5" cy="4.2" r="1.3" />
        <circle fill="currentColor" stroke="none" cx="15.5" cy="8.3" r="1" />
      </>
    ),
    layers: (
      <>
        <path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17" />
        <path d="M12 8.5c.8.9 1.8 1.5 3 1.8-.4 1.1-.4 2.3 0 3.4-1.2.3-2.2.9-3 1.8-.8-.9-1.8-1.5-3-1.8.4-1.1.4-2.3 0-3.4 1.2-.3 2.2-.9 3-1.8zM12 4.5c1.5 1.8 3.5 3 6 3.8-.8 2.4-.8 5 0 7.4-2.5.8-4.5 2-6 3.8-1.5-1.8-3.5-3-6-3.8.8-2.4.8-5 0-7.4 2.5-.8 4.5-2 6-3.8z" />
      </>
    ),
  },
  // New Year: fireworks, clock, star, gift, champagne sparkles.
  "new-year": {
    chart: (
      <>
        <path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5L19 19M19 5l-3.5 3.5M8.5 15.5L5 19" />
        <circle fill="currentColor" stroke="none" cx="12" cy="12" r="2.2" />
      </>
    ),
    users: (
      <>
        <circle
          fill="currentColor"
          fillOpacity="0.25"
          cx="12"
          cy="12"
          r="8.5"
        />
        <path d="M12 7v5l3.5 2" />
      </>
    ),
    shield: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.28"
          d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"
        />
      </>
    ),
    exercises: (
      <>
        <rect
          fill="currentColor"
          fillOpacity="0.25"
          x="4"
          y="9"
          width="16"
          height="12"
          rx="2"
        />
        <path d="M3 9h18M12 9v12M8.5 9C7 7 7.5 4.5 10 5c1.3.3 2 2.2 2 4M15.5 9C17 7 16.5 4.5 14 5c-1.3.3-2 2.2-2 4" />
      </>
    ),
    blog: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.25"
          d="M4 5h16v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"
        />
        <path d="M8 3v4M16 3v4M4 10h16M12 13v5M9.5 15.5L12 13" />
      </>
    ),
    book: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.25"
          d="M4 5a2 2 0 0 1 2-2h12a1 1 0 0 1 1 1v17H6a2 2 0 0 1-2-2z"
        />
        <path d="M8 3v18M11 8l2 4 2-4M13 12v4" />
      </>
    ),
    message: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.25"
          d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z"
        />
        <path d="M18.5 16.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
      </>
    ),
    globe: (
      <>
        <circle
          fill="currentColor"
          fillOpacity="0.22"
          cx="12"
          cy="12"
          r="8.5"
        />
        <path d="M3.5 12h17M12 3.5c2.5 2.5 2.5 14.5 0 17M12 3.5c-2.5 2.5-2.5 14.5 0 17" />
      </>
    ),
    sliders: (
      <>
        <path d="M8 3h8l-1 7a3 3 0 0 1-6 0zM12 13v7M9 20h6" />
        <circle fill="currentColor" stroke="none" cx="11" cy="6" r="0.9" />
        <circle fill="currentColor" stroke="none" cx="13.5" cy="7.5" r="0.8" />
      </>
    ),
    layers: (
      <>
        <path d="M12 3l2.2 5.4 5.8.5-4.4 3.8 1.3 5.7L12 15.3 7.1 18.4l1.3-5.7L4 8.9l5.8-.5z" />
      </>
    ),
  },
  // Mid-Autumn: full moon, star lantern, mooncake, rabbit ears, lotus.
  "mid-autumn": {
    chart: (
      <>
        <circle
          fill="currentColor"
          fillOpacity="0.28"
          cx="12"
          cy="12"
          r="8.5"
        />
        <circle cx="9.5" cy="9.5" r="1.6" />
        <circle cx="14.5" cy="14" r="2" />
      </>
    ),
    users: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.25"
          d="M9 11c-1.5-3.2-1.8-6.5-.2-7.3 1.5-.7 2.8 2 3.2 5.3.4-3.3 1.7-6 3.2-5.3 1.6.8 1.3 4.1-.2 7.3a5 5 0 1 1-6 0z"
        />
        <circle fill="currentColor" stroke="none" cx="10.2" cy="14.5" r="0.9" />
        <circle fill="currentColor" stroke="none" cx="13.8" cy="14.5" r="0.9" />
      </>
    ),
    shield: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.28"
          d="M12 2.5l2.7 6.3 6.8.6-5.2 4.4 1.6 6.7-5.9-3.5-5.9 3.5 1.6-6.7-5.2-4.4 6.8-.6z"
        />
        <circle cx="12" cy="12.2" r="2.6" />
      </>
    ),
    exercises: (
      <>
        <rect
          fill="currentColor"
          fillOpacity="0.26"
          x="4"
          y="5"
          width="16"
          height="14"
          rx="5"
        />
        <path d="M9 9h6M9 15h6M9 9v6M15 9v6" />
      </>
    ),
    blog: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.25"
          d="M12 4c2.8 3.2 3.6 6 2.4 9 3.2-1.2 5.4.2 6.1 3-3.2 1.8-6.2 2.4-8.5 1.5-2.3.9-5.3.3-8.5-1.5.7-2.8 2.9-4.2 6.1-3C8.4 10 9.2 7.2 12 4z"
        />
      </>
    ),
    book: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.25"
          d="M6 4h11a1 1 0 0 1 1 1v15H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z"
        />
        <path d="M8.5 4v16M12 9.5a3 3 0 1 0 2 5 2.4 2.4 0 0 1-2-5z" />
      </>
    ),
    message: (
      <>
        <ellipse
          fill="currentColor"
          fillOpacity="0.25"
          cx="12"
          cy="11"
          rx="6.5"
          ry="6"
        />
        <path d="M9 5h6M9 17h6M12 2v3M12 17v4" />
      </>
    ),
    globe: (
      <>
        <circle
          fill="currentColor"
          fillOpacity="0.26"
          cx="12"
          cy="11"
          r="7.5"
        />
        <path d="M3 18h18M6 15.5c3-1.4 9-1.4 12 0" />
      </>
    ),
    sliders: (
      <>
        <path
          fill="currentColor"
          fillOpacity="0.25"
          d="M6 10h11a2 2 0 0 1 0 4v1a5 5 0 0 1-10 0v-5z"
        />
        <path d="M17 11h2a2 2 0 0 1 0 4h-2M8 10c0-2 1.8-3 4-3s4 1 4 3M5 20h14" />
      </>
    ),
    layers: (
      <>
        <path d="M12 3l2.4 5.8 6.1.5-4.7 4 1.5 6-5.3-3.2-5.3 3.2 1.5-6-4.7-4 6.1-.5z" />
      </>
    ),
  },
};

/** Picture `name` of the menu in the set of `theme`; outlines by default. */
export function MenuIcon({ name, theme }) {
  const set = sets[theme];
  if (!set) return <PlainIcon name={name} />;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {set[name] || set.layers}
    </svg>
  );
}
