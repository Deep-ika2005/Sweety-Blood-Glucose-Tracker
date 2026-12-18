import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReadingForm from './ReadingForm.jsx';
import { getTodayLocal } from '../utils/format.js';

const today = getTodayLocal();

describe('ReadingForm', () => {
  it('requires a glucose value', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ReadingForm editing={null} onSubmit={onSubmit} onCancelEdit={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(screen.getByText('Enter a glucose value')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects values outside 40-600 and non-integers', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ReadingForm editing={null} onSubmit={onSubmit} onCancelEdit={() => {}} />);

    const valueInput = screen.getByLabelText('Glucose value');

    await user.type(valueInput, '700');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(screen.getByText('Glucose value must be between 40 and 600 mg/dL')).toBeInTheDocument();

    await user.clear(valueInput);
    await user.type(valueInput, '75.5');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(screen.getByText('Glucose value must be a whole number')).toBeInTheDocument();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a valid reading and clears the value for the next entry', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ReadingForm editing={null} onSubmit={onSubmit} onCancelEdit={() => {}} />);

    const valueInput = screen.getByLabelText('Glucose value');
    await user.type(valueInput, '110');
    await user.selectOptions(screen.getByLabelText('Time slot'), 'after_dinner');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        reading_date: today,
        slot: 'after_dinner',
        value: 110,
      });
    });
    await waitFor(() => expect(valueInput).toHaveValue(null));
  });

  it('prefills and submits edits', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const editing = {
      id: 9,
      reading_date: '2026-03-14',
      slot: 'before_dinner',
      value: 150,
    };

    render(<ReadingForm editing={editing} onSubmit={onSubmit} onCancelEdit={() => {}} />);

    expect(screen.getByText('Edit reading')).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toHaveValue('2026-03-14');
    expect(screen.getByLabelText('Time slot')).toHaveValue('before_dinner');
    expect(screen.getByLabelText('Glucose value')).toHaveValue(150);

    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        reading_date: '2026-03-14',
        slot: 'before_dinner',
        value: 150,
      });
    });
  });

  it('shows server-side errors such as a duplicate slot', async () => {
    const user = userEvent.setup();
    const onSubmit = vi
      .fn()
      .mockRejectedValue(
        new Error('You already have a reading for this slot on this date. Edit the existing reading instead.'),
      );

    render(<ReadingForm editing={null} onSubmit={onSubmit} onCancelEdit={() => {}} />);

    await user.type(screen.getByLabelText('Glucose value'), '120');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(
      await screen.findByText(/already have a reading for this slot/i),
    ).toBeInTheDocument();
  });
});
