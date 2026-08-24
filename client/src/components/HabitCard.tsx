import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Habit, CheckIn } from '../types';
import { createCheckIn, getCheckInHistory, deleteHabit } from '../api/habits';
import { getErrorMessage, formatLocalDate } from '../utils/helpers';

interface HabitCardProps {
  habit: Habit;
  userTimezone: string;
  todayLocalDate: string;
  onEdit: (habit: Habit) => void;
}

export default function HabitCard({
  habit,
  userTimezone,
  todayLocalDate,
  onEdit,
}: HabitCardProps) {
  const queryClient = useQueryClient();

  const [backfillDate, setBackfillDate] = useState('');
  const [checkInError, setCheckInError] = useState('');
  const [checkInSuccess, setCheckInSuccess] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [backfilling, setBackfilling] = useState(false);

  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<CheckIn[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [deleting, setDeleting] = useState(false);

  // ─── Today check-in ────────────────────────────────────────────────────────
  const handleCheckInToday = async () => {
    setCheckInError('');
    setCheckInSuccess('');
    setCheckingIn(true);
    try {
      await createCheckIn(habit.id, todayLocalDate);
      setCheckInSuccess('Checked in for today! 🔥');
      await queryClient.invalidateQueries({ queryKey: ['habits'] });
    } catch (err) {
      setCheckInError(getErrorMessage(err));
    } finally {
      setCheckingIn(false);
    }
  };

  // ─── Backfill ───────────────────────────────────────────────────────────────
  const handleBackfill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backfillDate) return;

    setCheckInError('');
    setCheckInSuccess('');
    setBackfilling(true);
    try {
      await createCheckIn(habit.id, backfillDate);
      setCheckInSuccess(`Backfilled ${formatLocalDate(backfillDate)}! 🔥`);
      setBackfillDate('');
      await queryClient.invalidateQueries({ queryKey: ['habits'] });
      // Refresh history if open
      if (showHistory) {
        const h = await getCheckInHistory(habit.id);
        setHistory(h);
      }
    } catch (err) {
      setCheckInError(getErrorMessage(err));
    } finally {
      setBackfilling(false);
    }
  };

  // ─── History ────────────────────────────────────────────────────────────────
  const handleToggleHistory = async () => {
    if (!showHistory) {
      setHistoryLoading(true);
      try {
        const h = await getCheckInHistory(habit.id);
        setHistory(h);
      } catch (err) {
        setCheckInError(getErrorMessage(err));
      } finally {
        setHistoryLoading(false);
      }
    }
    setShowHistory((prev) => !prev);
  };

  // ─── Delete habit ────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!window.confirm(`Delete habit "${habit.name}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await deleteHabit(habit.id);
      await queryClient.invalidateQueries({ queryKey: ['habits'] });
    } catch (err) {
      setCheckInError(getErrorMessage(err));
      setDeleting(false);
    }
  };

  const isCurrentStreakHot = habit.currentStreak > 0;

  // Calculate the habit's creation date to restrict backfill date picker
  const habitCreationDate = habit.createdAt.slice(0, 10);

  return (
    <div className={`habit-card ${habit.checkedInToday ? 'checked-in' : ''}`}>
      {/* ── Header ── */}
      <div className="habit-card-header">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="habit-card-name">{habit.name}</div>
          {habit.description && (
            <div className="habit-card-desc">{habit.description}</div>
          )}
        </div>
        <div className="habit-card-actions">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => onEdit(habit)}
            title="Edit habit"
            aria-label="Edit habit"
          >
            ✏️
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleDelete}
            disabled={deleting}
            title="Delete habit"
            aria-label="Delete habit"
          >
            {deleting ? '…' : '🗑️'}
          </button>
        </div>
      </div>

      {/* ── Streak stats ── */}
      <div className="streak-stats">
        <div className="streak-stat">
          <div className={`streak-stat-value ${isCurrentStreakHot ? 'hot' : ''}`}>
            {habit.currentStreak}
          </div>
          <div className="streak-stat-label">Current streak</div>
        </div>
        <div className="streak-stat">
          <div className="streak-stat-value">{habit.longestStreak}</div>
          <div className="streak-stat-label">Longest streak</div>
        </div>
      </div>

      {/* ── Feedback messages ── */}
      {checkInError && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '0.75rem' }}>
          {checkInError}
        </div>
      )}
      {checkInSuccess && (
        <div className="alert alert-success" role="status" style={{ marginBottom: '0.75rem' }}>
          {checkInSuccess}
        </div>
      )}

      {/* ── Check-in section ── */}
      <div className="checkin-section">
        {/* Today button */}
        {habit.checkedInToday ? (
          <div className="checked-badge">
            ✓ Checked in today ({formatLocalDate(todayLocalDate)})
          </div>
        ) : (
          <button
            className="btn btn-success btn-sm"
            onClick={handleCheckInToday}
            disabled={checkingIn}
            id={`checkin-today-${habit.id}`}
          >
            {checkingIn ? 'Checking in…' : `✓ Check in today`}
          </button>
        )}

        {/* Backfill */}
        <form onSubmit={handleBackfill} className="backfill-row">
          <span className="backfill-label">Backfill:</span>
          <input
            type="date"
            className="form-input"
            value={backfillDate}
            onChange={(e) => {
              setBackfillDate(e.target.value);
              setCheckInError('');
              setCheckInSuccess('');
            }}
            max={todayLocalDate}
            min={habitCreationDate}
            aria-label="Backfill date"
          />
          <button
            type="submit"
            className="btn btn-secondary btn-sm"
            disabled={!backfillDate || backfilling}
            id={`backfill-${habit.id}`}
          >
            {backfilling ? '…' : 'Add'}
          </button>
        </form>

        {/* History toggle */}
        <button
          className="btn btn-ghost btn-sm"
          onClick={handleToggleHistory}
          style={{ alignSelf: 'flex-start' }}
          id={`history-toggle-${habit.id}`}
        >
          {showHistory ? '▲ Hide history' : '▼ Show history'}
        </button>

        {/* History list */}
        {showHistory && (
          <div style={{ marginTop: '0.375rem' }}>
            {historyLoading ? (
              <div className="text-muted text-sm">Loading…</div>
            ) : history.length === 0 ? (
              <div className="text-muted text-sm">No check-ins yet.</div>
            ) : (
              <div className="history-list">
                {history.map((item) => (
                  <div key={item.id} className="history-item">
                    <span className="history-date">
                      {formatLocalDate(item.localDate)}
                    </span>
                    <span className="history-utc" title="UTC time recorded">
                      {new Date(item.checkedAtUtc).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: userTimezone,
                      })}{' '}
                      {userTimezone.split('/').pop()?.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
