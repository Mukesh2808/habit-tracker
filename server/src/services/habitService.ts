import prisma from '../lib/prisma';
import { CreateHabitInput, UpdateHabitInput } from '../validators/habitValidators';
import { calculateStreaks } from '../lib/streak';
import { getCurrentLocalDate, utcInstantToLocalDate } from '../lib/localDay';
import { habitNotFound } from '../errors/AppError';

/**
 * Returns all habits for the authenticated user with computed streak data.
 * Streak and checkedInToday are always computed server-side from check-in history.
 */
export async function getHabits(userId: string, timezone: string) {
  const habits = await prisma.habit.findMany({
    where: { userId },
    include: {
      checkIns: {
        select: { localDate: true },
        orderBy: { localDate: 'asc' },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const today = getCurrentLocalDate(timezone);

  return habits.map((habit: typeof habits[0]) => {
    const dates = habit.checkIns.map((c: { localDate: string }) => c.localDate);
    const { currentStreak, longestStreak } = calculateStreaks(dates, today);
    const checkedInToday = dates.includes(today);

    return {
      id: habit.id,
      name: habit.name,
      description: habit.description,
      currentStreak,
      longestStreak,
      checkedInToday,
      createdAt: habit.createdAt,
      updatedAt: habit.updatedAt,
    };
  });
}

/**
 * Returns a single habit with streak data. Enforces ownership.
 */
export async function getHabitById(habitId: string, userId: string, timezone: string) {
  const habit = await prisma.habit.findFirst({
    where: { id: habitId, userId },
    include: {
      checkIns: {
        select: { localDate: true },
        orderBy: { localDate: 'asc' },
      },
    },
  });

  if (!habit) throw habitNotFound();

  const today = getCurrentLocalDate(timezone);
  const dates = habit.checkIns.map((c: { localDate: string }) => c.localDate);
  const { currentStreak, longestStreak } = calculateStreaks(dates, today);
  const checkedInToday = dates.includes(today);

  return {
    id: habit.id,
    name: habit.name,
    description: habit.description,
    currentStreak,
    longestStreak,
    checkedInToday,
    createdAt: habit.createdAt,
    updatedAt: habit.updatedAt,
  };
}

/**
 * Creates a new habit for the authenticated user.
 */
export async function createHabit(
  userId: string,
  input: CreateHabitInput
) {
  const habit = await prisma.habit.create({
    data: {
      userId,
      name: input.name,
      description: input.description,
    },
  });

  return {
    id: habit.id,
    name: habit.name,
    description: habit.description,
    currentStreak: 0,
    longestStreak: 0,
    checkedInToday: false,
    createdAt: habit.createdAt,
    updatedAt: habit.updatedAt,
  };
}

/**
 * Updates a habit's name and/or description. Enforces ownership.
 */
export async function updateHabit(
  habitId: string,
  userId: string,
  timezone: string,
  input: UpdateHabitInput
) {
  const existing = await prisma.habit.findFirst({ where: { id: habitId, userId } });
  if (!existing) throw habitNotFound();

  const habit = await prisma.habit.update({
    where: { id: habitId },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.description !== undefined && { description: input.description }),
    },
    include: {
      checkIns: {
        select: { localDate: true },
        orderBy: { localDate: 'asc' },
      },
    },
  });

  const today = getCurrentLocalDate(timezone);
  const dates = habit.checkIns.map((c: { localDate: string }) => c.localDate);
  const { currentStreak, longestStreak } = calculateStreaks(dates, today);

  return {
    id: habit.id,
    name: habit.name,
    description: habit.description,
    currentStreak,
    longestStreak,
    checkedInToday: dates.includes(today),
    createdAt: habit.createdAt,
    updatedAt: habit.updatedAt,
  };
}

/**
 * Deletes a habit. Enforces ownership.
 * All associated check-ins are cascade-deleted by the DB constraint.
 */
export async function deleteHabit(habitId: string, userId: string) {
  const existing = await prisma.habit.findFirst({ where: { id: habitId, userId } });
  if (!existing) throw habitNotFound();

  await prisma.habit.delete({ where: { id: habitId } });
}

/**
 * Returns the habit's earliest valid local date for check-ins.
 * This converts the habit's createdAt UTC timestamp to the owner's timezone.
 *
 * Example:
 *   Habit created at 2026-08-10T23:30:00Z in Asia/Kolkata
 *   → 2026-08-11 (03:00 IST next day)
 *   → Earliest valid check-in date: 2026-08-11
 */
export function getHabitCreationLocalDate(
  habitCreatedAt: Date,
  timezone: string
): string {
  return utcInstantToLocalDate(habitCreatedAt, timezone);
}
