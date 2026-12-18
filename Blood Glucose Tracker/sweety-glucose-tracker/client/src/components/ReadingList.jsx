import { useState } from 'react';
import { formatDate, slotLabel } from '../utils/format.js';

export default function ReadingList({
  readings,
  loading,
  error,
  editingId,
  today,
  onEdit,
  onDelete,
}) {
  const [confirmingId, setConfirmingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  async function handleConfirmDelete(reading) {
    setDeletingId(reading.id);
    try {
      await onDelete(reading);
    } finally {
      setDeletingId(null);
      setConfirmingId(null);
    }
  }

  return (
    <div className="card readings-card">
      <div className="card-head">
        <div>
          <p className="eyebrow">History</p>
          <h2>All readings</h2>
        </div>
        <span className="count-pill">
          {loading ? 'Loading…' : `${readings.length} ${readings.length === 1 ? 'reading' : 'readings'}`}
        </span>
      </div>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      {!error && loading && readings.length === 0 && (
        <p className="state-msg">Loading your readings…</p>
      )}

      {!error && !loading && readings.length === 0 && (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="34" height="34">
              <rect x="4" y="5" width="16" height="15" rx="3" />
              <path d="M8 3v4M16 3v4M4 10h16" strokeLinecap="round" />
              <path d="M12 13v4M10 15h4" strokeLinecap="round" />
            </svg>
          </span>
          <p className="empty-title">No readings yet</p>
          <p className="muted">Use the form to add your first reading of the day.</p>
        </div>
      )}

      {readings.length > 0 && (
        <div className="table-wrap">
          <table className="readings-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Time slot</th>
                <th scope="col" className="num">Glucose</th>
                <th scope="col" className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((reading) => {
                const isEditing = editingId === reading.id;
                const isConfirming = confirmingId === reading.id;
                return (
                  <tr key={reading.id} className={isEditing ? 'row-editing' : undefined}>
                    <td>
                      <span className="date-cell">
                        {formatDate(reading.reading_date)}
                        {reading.reading_date === today && <span className="today-pill">Today</span>}
                      </span>
                    </td>
                    <td>{slotLabel(reading.slot)}</td>
                    <td className="num">
                      <span className="glucose-value">{reading.value}</span>
                      <span className="unit-small">mg/dL</span>
                    </td>
                    <td className="actions-cell">
                      {isConfirming ? (
                        <div className="confirm-group">
                          <span className="confirm-text">Delete?</span>
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            disabled={deletingId === reading.id}
                            onClick={() => handleConfirmDelete(reading)}
                          >
                            {deletingId === reading.id ? 'Deleting…' : 'Yes'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            disabled={deletingId === reading.id}
                            onClick={() => setConfirmingId(null)}
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => {
                              setConfirmingId(null);
                              onEdit(reading);
                            }}
                          >
                            {isEditing ? 'Editing…' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs btn-ghost-danger"
                            onClick={() => setConfirmingId(reading.id)}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
