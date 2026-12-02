export function Brand() {
  return (
    <span className="brand" role="img" aria-label="with&go">
      <span aria-hidden="true">WITH</span>
      <svg className="brand-mark" viewBox="0 0 60 60" fill="none" aria-hidden="true" focusable="false">
        <circle cx="20" cy="9" r="6" className="brand-green-fill" />
        <circle cx="41" cy="13" r="5.5" className="brand-lime-fill" />
        <path d="M43 25v13" className="brand-lime-stroke" strokeWidth="7" strokeLinecap="round" />
        <path d="M22 44c-6-6-4-14 4-17" className="brand-lime-stroke" strokeWidth="6" strokeLinecap="round" />
        <path d="M14 52C7 44 12 34 20 27c7-7 15-6 20 3l7 16" className="brand-green-stroke" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span aria-hidden="true">GO</span>
    </span>
  );
}
