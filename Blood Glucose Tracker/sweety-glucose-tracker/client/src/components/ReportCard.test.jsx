import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ReportCard from './ReportCard.jsx';

const dailyReport = {
  type: 'daily',
  date: '2026-03-15',
  from: '2026-03-15',
  to: '2026-03-15',
  highest: 130,
  lowest: 121,
  average: 125.5,
  total: 2,
  readings: [
    { id: 1, reading_date: '2026-03-15', slot: 'before_breakfast', value: 121 },
    { id: 2, reading_date: '2026-03-15', slot: 'after_breakfast', value: 130 },
  ],
};

describe('ReportCard', () => {
  it('shows all statistics and the individual readings for a daily report', () => {
    render(<ReportCard report={dailyReport} loading={false} error="" />);

    expect(screen.getByText('Daily report')).toBeInTheDocument();
    expect(screen.getByText('15 Mar 2026')).toBeInTheDocument();
    expect(screen.getByText('Highest')).toBeInTheDocument();
    expect(screen.getByText('Lowest')).toBeInTheDocument();
    expect(screen.getByText('Average')).toBeInTheDocument();
    expect(screen.getByText('Total readings')).toBeInTheDocument();
    expect(screen.getByText(/125\.5/)).toBeInTheDocument();
    expect(screen.getAllByText(/130/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/121/).length).toBeGreaterThan(0);

    expect(screen.getByText('Readings on 15 Mar 2026')).toBeInTheDocument();
    expect(screen.getByText('Before Breakfast')).toBeInTheDocument();
    expect(screen.getByText('After Breakfast')).toBeInTheDocument();
  });

  it('shows a range but no individual readings for month-to-date reports', () => {
    const report = {
      type: 'month_to_date',
      date: '2026-03-15',
      from: '2026-03-01',
      to: '2026-03-15',
      highest: 160,
      lowest: 70,
      average: 112.9,
      total: 11,
    };

    render(<ReportCard report={report} loading={false} error="" />);

    expect(screen.getByText('Month-to-date report')).toBeInTheDocument();
    expect(screen.getByText('1 Mar 2026 – 15 Mar 2026')).toBeInTheDocument();
    expect(screen.getByText(/112\.9/)).toBeInTheDocument();
    expect(screen.queryByText(/Readings on/)).not.toBeInTheDocument();
  });

  it('renders a friendly empty state when the period has no readings', () => {
    render(
      <ReportCard
        report={{
          type: 'previous_month',
          date: '2026-06-15',
          from: '2026-05-01',
          to: '2026-05-31',
          highest: null,
          lowest: null,
          average: null,
          total: 0,
        }}
        loading={false}
        error=""
      />,
    );

    expect(screen.getByText('No readings in this period')).toBeInTheDocument();
    expect(screen.getByText('Previous month report')).toBeInTheDocument();
  });

  it('shows a loading state and an error state', () => {
    const { rerender } = render(<ReportCard report={null} loading error="" />);
    expect(screen.getByText('Loading report…')).toBeInTheDocument();

    rerender(<ReportCard report={null} loading={false} error="Could not load the report." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the report.');
  });
});
