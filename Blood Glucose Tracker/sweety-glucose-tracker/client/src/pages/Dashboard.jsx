import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import StatCard from '../components/StatCard.jsx';
import ReadingForm from '../components/ReadingForm.jsx';
import ReadingList from '../components/ReadingList.jsx';
import ReportCard from '../components/ReportCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { getErrorMessage } from '../services/api.js';
import {
  formatAverage,
  formatLongDate,
  formatValue,
  getTodayLocal,
  slotLabel,
} from '../utils/format.js';

const REPORT_TABS = [
  { id: 'daily', label: 'Daily' },
  { id: 'month_to_date', label: 'Month-to-date' },
  { id: 'previous_month', label: 'Previous month' },
];

const REPORT_ENDPOINTS = {
  daily: '/reports/daily',
  month_to_date: '/reports/month-to-date',
  previous_month: '/reports/previous-month',
};

const REPORT_DATE_LABELS = {
  daily: 'Report date',
  month_to_date: 'Up to date',
  previous_month: "Date in the next month",
};

const REPORT_HINTS = {
  daily: 'Statistics and every reading for the selected day.',
  month_to_date: 'Statistics from the 1st of that month through the selected date.',
  previous_month: 'The whole calendar month before the selected date.',
};

export default function Dashboard() {
  const { user } = useAuth();
  const today = useMemo(() => getTodayLocal(), []);

  const [readings, setReadings] = useState([]);
  const [readingsLoading, setReadingsLoading] = useState(true);
  const [readingsError, setReadingsError] = useState('');
  const [todaySummary, setTodaySummary] = useState(null);
  const [editing, setEditing] = useState(null);
  const [version, setVersion] = useState(0);

  const [reportType, setReportType] = useState('daily');
  const [reportDate, setReportDate] = useState(today);
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState('');

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const formCardRef = useRef(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(toastTimer.current);
    },
    [],
  );

  // Dashboard data: the full reading history and today's summary.
  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setReadingsLoading(true);
      setReadingsError('');
      try {
        const [listResponse, todayResponse] = await Promise.all([
          api.get('/readings'),
          api.get(`/reports/daily?date=${today}`),
        ]);
        if (cancelled) return;
        setReadings(listResponse.data.readings);
        setTodaySummary(todayResponse.data.report);
      } catch (err) {
        if (cancelled) return;
        setReadingsError(getErrorMessage(err, 'Could not load your readings.'));
      } finally {
        if (!cancelled) setReadingsLoading(false);
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [today, version]);

  // Selected report (daily / month-to-date / previous month).
  useEffect(() => {
    if (!reportDate) {
      setReport(null);
      setReportError('Choose a date to view a report.');
      setReportLoading(false);
      return undefined;
    }

    let cancelled = false;
    setReportLoading(true);
    setReportError('');

    api
      .get(`${REPORT_ENDPOINTS[reportType]}?date=${reportDate}`)
      .then(({ data }) => {
        if (!cancelled) setReport(data.report);
      })
      .catch((err) => {
        if (!cancelled) setReportError(getErrorMessage(err, 'Could not load the report.'));
      })
      .finally(() => {
        if (!cancelled) setReportLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reportType, reportDate, version]);

  const handleSubmit = useCallback(
    async (payload) => {
      try {
        if (editing) {
          await api.put(`/readings/${editing.id}`, payload);
          setEditing(null);
          showToast('success', 'Reading updated successfully.');
        } else {
          await api.post('/readings', payload);
          showToast('success', 'Reading added successfully.');
        }
        setVersion((current) => current + 1);
      } catch (err) {
        throw new Error(getErrorMessage(err, 'Could not save the reading.'));
      }
    },
    [editing, showToast],
  );

  const handleDelete = useCallback(
    async (reading) => {
      try {
        await api.delete(`/readings/${reading.id}`);
        setEditing((current) => (current?.id === reading.id ? null : current));
        showToast(
          'success',
          `Reading deleted (${slotLabel(reading.slot)}).`,
        );
        setVersion((current) => current + 1);
      } catch (err) {
        showToast('error', getErrorMessage(err, 'Could not delete the reading.'));
      }
    },
    [showToast],
  );

  function handleEdit(reading) {
    setEditing(reading);
    try {
      formCardRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    } catch {
      // Scroll is a progressive enhancement only.
    }
  }

  const firstName = user?.name?.split(/\s+/)[0] || 'there';
  const todayTotal = todaySummary?.total ?? 0;

  return (
    <div className="app-shell">
      <Navbar />

      <main className="dashboard">
        <header className="welcome">
          <div>
            <p className="eyebrow">Today at a glance</p>
            <h1>Welcome back, {firstName}.</h1>
            <p className="welcome-sub">{formatLongDate(today)}</p>
          </div>
          <div className="welcome-chip">
            <svg viewBox="0 0 24 24" fill="none" width="16" height="16" aria-hidden="true">
              <rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
              <path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            Private to your account
          </div>
        </header>

        <section className="stats-grid" aria-label="Today's glucose summary">
          <StatCard
            tone="high"
            label="Highest today"
            value={formatValue(todaySummary?.highest)}
            unit={todaySummary?.highest != null ? 'mg/dL' : undefined}
            hint="Today's peak reading"
          />
          <StatCard
            tone="low"
            label="Lowest today"
            value={formatValue(todaySummary?.lowest)}
            unit={todaySummary?.lowest != null ? 'mg/dL' : undefined}
            hint="Today's lowest reading"
          />
          <StatCard
            tone="average"
            label="Average today"
            value={formatAverage(todaySummary?.average)}
            unit={todaySummary?.average != null ? 'mg/dL' : undefined}
            hint="One decimal precision"
          />
          <StatCard
            tone="count"
            label="Readings today"
            value={formatValue(todaySummary ? todayTotal : undefined)}
            unit={todaySummary ? '/ 4' : undefined}
            hint={todayTotal >= 4 ? 'All slots recorded' : `${4 - todayTotal} slot(s) left today`}
          />
        </section>

        <div className="dashboard-grid">
          <div ref={formCardRef} className="form-column">
            <ReadingForm
              editing={editing}
              onSubmit={handleSubmit}
              onCancelEdit={() => setEditing(null)}
            />
          </div>

          <div className="table-column">
            <ReadingList
              readings={readings}
              loading={readingsLoading}
              error={readingsError}
              editingId={editing?.id}
              today={today}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          </div>
        </div>

        <section className="reports-section" aria-labelledby="reports-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Insights</p>
              <h2 id="reports-title">Reports</h2>
            </div>
            <p className="section-copy">{REPORT_HINTS[reportType]}</p>
          </div>

          <div className="card report-controls">
            <div className="tabs" role="tablist" aria-label="Report type">
              {REPORT_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={reportType === tab.id}
                  aria-controls="report-panel"
                  className={`tab ${reportType === tab.id ? 'is-active' : ''}`}
                  onClick={() => setReportType(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="report-date-picker">
              <label htmlFor="report-date">{REPORT_DATE_LABELS[reportType]}</label>
              <input
                id="report-date"
                type="date"
                value={reportDate}
                max={today}
                onChange={(event) => setReportDate(event.target.value)}
              />
            </div>
          </div>

          <div id="report-panel" role="tabpanel" aria-labelledby={`tab-${reportType}`}>
            <ReportCard report={report} loading={reportLoading} error={reportError} />
          </div>
        </section>

        <footer className="dashboard-footer">
          <p>Sweety · Blood Glucose Tracker</p>
          <p>Values are shown in mg/dL. Your readings are private to your account.</p>
        </footer>
      </main>

      {toast && (
        <div className={`toast toast-${toast.type}`} role="status" aria-live="polite">
          <span className="toast-icon" aria-hidden="true">
            {toast.type === 'success' ? '✓' : '!'}
          </span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
