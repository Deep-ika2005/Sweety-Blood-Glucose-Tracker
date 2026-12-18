const ICONS = {
  high: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
      <path d="M4 17 10 11l4 4 6-8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 7v5h-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  low: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
      <path d="M4 7l6 6 4-4 6 8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 17v-5h-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  average: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
      <path d="M5 19 9 5h6l4 14" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 13h9" strokeLinecap="round" />
    </svg>
  ),
  count: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 9h8M8 13h8M8 17h4" strokeLinecap="round" />
    </svg>
  ),
};

export default function StatCard({ tone = 'average', label, value, unit, hint }) {
  return (
    <article className={`stat-card tone-${tone}`}>
      <div className="stat-top">
        <span className="stat-icon" aria-hidden="true">
          {ICONS[tone] || ICONS.average}
        </span>
        <span className="stat-label">{label}</span>
      </div>
      <p className="stat-value">
        {value}
        {unit && <span className="stat-unit">{unit}</span>}
      </p>
      {hint && <p className="stat-hint">{hint}</p>}
    </article>
  );
}
