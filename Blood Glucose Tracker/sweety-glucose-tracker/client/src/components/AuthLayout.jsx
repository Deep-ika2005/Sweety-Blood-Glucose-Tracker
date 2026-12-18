export default function AuthLayout({ heading, subheading, children }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <aside className="auth-aside">
          <div className="auth-brand">
            <span className="brand-mark brand-mark-light" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" width="24" height="24">
                <path
                  d="M12 3c3.1 3.9 5.8 7.2 5.8 10.5A5.8 5.8 0 0 1 12 19.3a5.8 5.8 0 0 1-5.8-5.8C6.2 10.2 8.9 6.9 12 3Z"
                  fill="currentColor"
                />
                <path
                  d="M9.8 14.2c0 1.5.9 2.6 2.1 2.9"
                  stroke="#0f766e"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="auth-brand-name">Sweety</span>
          </div>

          <h1>
            Your blood glucose,
            <br />
            <em>gently</em> tracked.
          </h1>
          <p className="auth-aside-copy">
            Four daily readings, clear reports, and complete peace of mind — everything in one
            calm, private dashboard.
          </p>

          <ul className="auth-points">
            <li>
              <span className="auth-check" aria-hidden="true">✓</span>
              Record up to four readings every day
            </li>
            <li>
              <span className="auth-check" aria-hidden="true">✓</span>
              Daily, month-to-date and previous-month reports
            </li>
            <li>
              <span className="auth-check" aria-hidden="true">✓</span>
              Your data is visible only to your account
            </li>
          </ul>

          <p className="auth-aside-footnote">Small steps, better days.</p>
        </aside>

        <main className="auth-main">
          <p className="eyebrow">Welcome</p>
          <h2>{heading}</h2>
          <p className="auth-subheading">{subheading}</p>
          {children}
        </main>
      </div>
    </div>
  );
}
