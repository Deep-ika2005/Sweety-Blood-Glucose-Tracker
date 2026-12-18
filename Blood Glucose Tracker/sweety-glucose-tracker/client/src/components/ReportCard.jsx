import { formatAverage, formatDate, formatRange, slotLabel } from '../utils/format.js';

const TITLES = {
  daily: 'Daily report',
  month_to_date: 'Month-to-date report',
  previous_month: 'Previous month report',
};

export default function ReportCard({ report, loading, error }) {
  if (error) {
    return (
      <div className="card report-card">
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      </div>
    );
  }

  if (loading && !report) {
    return (
      <div className="card report-card" aria-busy="true">
        <p className="state-msg">Loading report…</p>
      </div>
    );
  }

  if (!report) return null;

  const hasData = report.total > 0;

  return (
    <div className={`card report-card ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
      <div className="report-head">
        <div>
          <p className="eyebrow">{TITLES[report.type] || 'Report'}</p>
          <h3>{formatRange(report.from, report.to)}</h3>
        </div>
        {loading && <span className="report-updating">Updating…</span>}
      </div>

      {!hasData ? (
        <div className="empty-state compact">
          <span className="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="32" height="32">
              <path d="M5 19 9 5h6l4 14" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M7.5 13h9" strokeLinecap="round" />
            </svg>
          </span>
          <p className="empty-title">No readings in this period</p>
          <p className="muted">Add a reading or pick a different date to see statistics.</p>
        </div>
      ) : (
        <>
          <dl className="report-stats">
            <div className="report-stat">
              <dt>Highest</dt>
              <dd>
                {report.highest}
                <span>mg/dL</span>
              </dd>
            </div>
            <div className="report-stat">
              <dt>Lowest</dt>
              <dd>
                {report.lowest}
                <span>mg/dL</span>
              </dd>
            </div>
            <div className="report-stat">
              <dt>Average</dt>
              <dd>
                {formatAverage(report.average)}
                <span>mg/dL</span>
              </dd>
            </div>
            <div className="report-stat">
              <dt>Total readings</dt>
              <dd>{report.total}</dd>
            </div>
          </dl>

          {report.type === 'daily' && (
            <div className="report-readings">
              <h4>Readings on {formatDate(report.date)}</h4>
              <ul className="report-reading-list">
                {report.readings.map((reading) => (
                  <li key={reading.id}>
                    <span className="slot-name">{slotLabel(reading.slot)}</span>
                    <span className="slot-value">
                      {reading.value} <small>mg/dL</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
