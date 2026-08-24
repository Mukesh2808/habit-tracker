import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getHabits } from '../api/habits';
import { useAuth } from '../context/AuthContext';
import { Habit } from '../types';
import HabitCard from '../components/HabitCard';
import HabitFormModal from '../components/HabitFormModal';

/**
 * Returns the user's current local date in YYYY-MM-DD format.
 * This is used as the "today" reference for the check-in buttons.
 *
 * NOTE: The frontend derives this for UX purposes only (e.g., setting date
 * picker defaults). The backend independently validates against the stored
 * user timezone and is the authoritative source of truth.
 */
function getLocalDateForTimezone(timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(
    new Date()
  );
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  const {
    data: habits,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['habits'],
    queryFn: getHabits,
    staleTime: 30_000, // 30 seconds
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const todayLocalDate = user ? getLocalDateForTimezone(user.timezone) : '';

  if (!user) return null;

  return (
    <>
      {/* Navbar */}
      <nav className="navbar">
        <Link to="/dashboard" className="navbar-brand">
          🔥 <span>Habit</span>Tracker
        </Link>
        <div className="navbar-user">
          <span className="navbar-timezone" title="Your timezone">
            🌐 {user.timezone}
          </span>
          <span className="text-muted text-sm">{user.email}</span>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </nav>

      <div className="container">
        <div className="page">
          {/* Header */}
          <div className="dashboard-header">
            <div>
              <h1>Your Habits</h1>
              <p className="text-muted text-sm" style={{ marginTop: '0.25rem' }}>
                Today in {user.timezone}:{' '}
                <strong style={{ color: 'var(--color-text)' }}>
                  {todayLocalDate}
                </strong>
              </p>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => setShowCreateModal(true)}
              id="add-habit-btn"
            >
              + Add Habit
            </button>
          </div>

          {/* Content */}
          {isLoading && (
            <div className="loading-spinner">
              <div className="spinner" />
              Loading habits…
            </div>
          )}

          {error && (
            <div className="alert alert-error">
              Failed to load habits. Please try again.
            </div>
          )}

          {!isLoading && habits && habits.length === 0 && (
            <div className="empty-state">
              <h3>No habits yet.</h3>
              <p>Create your first habit to start tracking your streaks.</p>
              <button
                className="btn btn-primary"
                onClick={() => setShowCreateModal(true)}
              >
                + Create your first habit
              </button>
            </div>
          )}

          {habits && habits.length > 0 && (
            <div className="habits-grid">
              {habits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  userTimezone={user.timezone}
                  todayLocalDate={todayLocalDate}
                  onEdit={(h) => setEditingHabit(h)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {(showCreateModal || editingHabit) && (
        <HabitFormModal
          habit={editingHabit}
          onClose={() => {
            setShowCreateModal(false);
            setEditingHabit(null);
          }}
        />
      )}
    </>
  );
}
