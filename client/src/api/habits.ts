import apiClient from './client';
import { Habit, CheckIn, CheckInResponse } from '../types';

// ─── Habits ───────────────────────────────────────────────────────────────────

export async function getHabits(): Promise<Habit[]> {
  const res = await apiClient.get<Habit[]>('/habits');
  return res.data;
}

export async function getHabit(habitId: string): Promise<Habit> {
  const res = await apiClient.get<Habit>(`/habits/${habitId}`);
  return res.data;
}

export async function createHabit(data: {
  name: string;
  description?: string;
}): Promise<Habit> {
  const res = await apiClient.post<Habit>('/habits', data);
  return res.data;
}

export async function updateHabit(
  habitId: string,
  data: { name?: string; description?: string | null }
): Promise<Habit> {
  const res = await apiClient.patch<Habit>(`/habits/${habitId}`, data);
  return res.data;
}

export async function deleteHabit(habitId: string): Promise<void> {
  await apiClient.delete(`/habits/${habitId}`);
}

// ─── Check-ins ────────────────────────────────────────────────────────────────

export async function createCheckIn(
  habitId: string,
  date: string
): Promise<CheckInResponse> {
  const res = await apiClient.post<CheckInResponse>(
    `/habits/${habitId}/check-ins`,
    { date }
  );
  return res.data;
}

export async function getCheckInHistory(habitId: string): Promise<CheckIn[]> {
  const res = await apiClient.get<CheckIn[]>(`/habits/${habitId}/check-ins`);
  return res.data;
}

export async function deleteCheckIn(
  habitId: string,
  date: string
): Promise<void> {
  await apiClient.delete(`/habits/${habitId}/check-ins/${date}`);
}
