// Shared vector identity: Cyrillic Я with a book-page counterform.
export const russoMarkPath =
  "M50 12H105V18C97 18 94 22 94 30V77L103 105C88 97 70 94 49 100L56 77H66V65H56L42 90C31 104 14 107 4 93C16 97 23 88 30 79L44 63C24 60 16 52 16 40C16 23 29 12 50 12ZM64 20C46 20 35 27 35 41C35 52 44 57 64 57H71V20ZM62 80C72 77 83 77 92 81L94 88C82 83 70 84 58 88ZM55 93C70 87 84 89 96 94L98 99C83 94 68 93 51 99Z";

export function BrandLogo() {
  return (
    <span className="brand-logo" aria-hidden="true">
      <svg
        className="brand-logo-symbol"
        viewBox="0 0 112 112"
        fill="currentColor"
        focusable="false"
      >
        <path d={russoMarkPath} fillRule="evenodd" />
      </svg>
      <span className="brand-logo-wordmark">russo.</span>
    </span>
  );
}
