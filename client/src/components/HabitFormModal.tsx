import React, { useState, useEffect } from 'react';
import { Habit } from '../types';
import { createHabit, updateHabit } from '../api/habits';
import { getErrorMessage } from '../utils/helpers';
import { useQueryClient } from '@tanstack/react-query';

interface HabitFormModalProps {
  habit?: Habit | null; // if provided → edit mode, else → create mode
  onClose: () => void;
}

export default function HabitFormModal({ habit, onClose }: HabitFormModalProps) {
  const queryClient = useQueryClient();
  const isEdit = !!habit;

  const [name, setName] = useState(habit?.name ?? '');
  const [description, setDescription] = useState(habit?.description ?? '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setName(habit?.name ?? '');
    setDescription(habit?.description ?? '');
  }, [habit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Habit name is required.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      if (isEdit && habit) {
        await updateHabit(habit.id, {
          name: name.trim(),
          description: description.trim() || null,
        });
      } else {
        await createHabit({
          name: name.trim(),
          description: description.trim() || undefined,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ['habits'] });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="habit-form-title">
        <div className="modal-header">
          <h2 id="habit-form-title">{isEdit ? 'Edit Habit' : 'New Habit'}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="habit-name" className="form-label">
              Name <span style={{ color: 'var(--color-danger)' }}>*</span>
            </label>
            <input
              id="habit-name"
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Run, Read, Meditate"
              required
              maxLength={100}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="habit-description" className="form-label">
              Description <span className="text-muted text-sm">(optional)</span>
            </label>
            <textarea
              id="habit-description"
              className="form-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Run for at least 20 minutes"
              maxLength={500}
              rows={3}
              style={{ resize: 'vertical' }}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              id="habit-form-submit"
            >
              {loading ? 'Saving…' : isEdit ? 'Save changes' : 'Create habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
