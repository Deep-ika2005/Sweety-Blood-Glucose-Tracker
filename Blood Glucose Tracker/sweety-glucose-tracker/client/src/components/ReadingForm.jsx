import { useEffect, useRef, useState } from 'react';
import {
  SLOTS,
  MIN_GLUCOSE,
  MAX_GLUCOSE,
  getTodayLocal,
  formatDate,
  slotLabel,
} from '../utils/format.js';

function validateReading({ date, slot, value, today }) {
  const errors = {};

  if (!date) {
    errors.reading_date = 'Reading date is required';
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.reading_date = 'Enter a valid date';
  } else if (date > today) {
    errors.reading_date = 'Reading date cannot be in the future';
  }

  if (!SLOTS.some((option) => option.value === slot)) {
    errors.slot = 'Choose a time slot';
  }

  const trimmed = String(value).trim();
  if (!trimmed) {
    errors.value = 'Enter a glucose value';
  } else if (!/^\d+$/.test(trimmed)) {
    errors.value = 'Glucose value must be a whole number';
  } else if (Number(trimmed) < MIN_GLUCOSE || Number(trimmed) > MAX_GLUCOSE) {
    errors.value = `Glucose value must be between ${MIN_GLUCOSE} and ${MAX_GLUCOSE} mg/dL`;
  }

  return errors;
}

export default function ReadingForm({ editing, onSubmit, onCancelEdit }) {
  const today = getTodayLocal();
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState(SLOTS[0].value);
  const [value, setValue] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const valueRef = useRef(null);

  useEffect(() => {
    if (editing) {
      setDate(editing.reading_date);
      setSlot(editing.slot);
      setValue(String(editing.value));
    } else {
      setDate(getTodayLocal());
      setSlot(SLOTS[0].value);
      setValue('');
    }
    setErrors({});
    setServerError('');
  }, [editing]);

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validateReading({ date, slot, value, today });
    setErrors(nextErrors);
    setServerError('');

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({
        reading_date: date,
        slot,
        value: Number(String(value).trim()),
      });
      if (!editing) {
        // Keep the date and slot for quick successive entry.
        setValue('');
        valueRef.current?.focus();
      }
    } catch (err) {
      setServerError(err?.message || 'Could not save the reading. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card form-card">
      <div className="card-head">
        <div>
          <p className="eyebrow">{editing ? 'Update record' : 'New record'}</p>
          <h2>{editing ? 'Edit reading' : 'Add a reading'}</h2>
        </div>
      </div>

      {editing && (
        <div className="editing-banner" role="status">
          <span>
            Editing <strong>{slotLabel(editing.slot)}</strong> on{' '}
            <strong>{formatDate(editing.reading_date)}</strong>
          </span>
        </div>
      )}

      {serverError && (
        <p className="alert alert-error" role="alert">
          {serverError}
        </p>
      )}

      <form className="reading-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="reading-date">Date</label>
          <input
            id="reading-date"
            name="reading_date"
            type="date"
            value={date}
            max={today}
            onChange={(event) => setDate(event.target.value)}
            aria-invalid={Boolean(errors.reading_date)}
            aria-describedby={errors.reading_date ? 'reading-date-error' : undefined}
          />
          {errors.reading_date && (
            <p className="field-error" id="reading-date-error" role="alert">
              {errors.reading_date}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="reading-slot">Time slot</label>
          <select
            id="reading-slot"
            name="slot"
            value={slot}
            onChange={(event) => setSlot(event.target.value)}
            aria-invalid={Boolean(errors.slot)}
            aria-describedby={errors.slot ? 'reading-slot-error' : undefined}
          >
            {SLOTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.slot && (
            <p className="field-error" id="reading-slot-error" role="alert">
              {errors.slot}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="reading-value">Glucose value</label>
          <div className="input-with-unit">
            <input
              id="reading-value"
              name="value"
              ref={valueRef}
              type="number"
              inputMode="numeric"
              min={MIN_GLUCOSE}
              max={MAX_GLUCOSE}
              step="1"
              placeholder="e.g. 110"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              aria-invalid={Boolean(errors.value)}
              aria-describedby={
                errors.value ? 'reading-value-error' : 'reading-value-hint'
              }
            />
            <span className="input-unit">mg/dL</span>
          </div>
          {errors.value ? (
            <p className="field-error" id="reading-value-error" role="alert">
              {errors.value}
            </p>
          ) : (
            <p className="field-hint" id="reading-value-hint">
              Whole number between {MIN_GLUCOSE} and {MAX_GLUCOSE}.
            </p>
          )}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Add reading'}
          </button>
          {editing && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onCancelEdit}
              disabled={submitting}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
