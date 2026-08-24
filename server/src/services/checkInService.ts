import prisma from '../lib/prisma';
import { calculateStreaks } from '../lib/streak';
import {
  getCurrentLocalDate,
  isFutureLocalDate,
} from '../lib/localDay';
import { getHabitCreationLocalDate } from './habitService';
import {
  habitNotFound,
  futureDate,
  dateBeforeHabitCreation,
  duplicateCheckIn,
} from '../errors/AppError';

/**
 * Creates a check-in for the given habit on the specified local date.
 *
 * Validation sequence:
 *  1. Habit exists and belongs to this user
 *  2. Date format (already validated by Zod)
 *  3. Date is not in the user's local future
 *  4. Date is not before the habit's local creation day
 *  5. No duplicate for this habit + localDate combination
 *
 * Stores:
 *  - checkedAtUtc: the actual UTC instant the user submitted this check-in
 *    (even for backfills — it records WHEN the record was entered, not WHICH day)
 *  - localDate: the logical calendar day this check-in counts toward
 */
export async function createCheckIn(
  habitId: string,
  userId: string,
  timezone: string,
  requestedDate: string
) {
  // 1. Verify ownership — respond with 404 not 403 to avoid leaking existence
  const habit = await prisma.habit.findFirst({
    where: { id: habitId, userId },
  });
  if (!habit) throw habitNotFound();

  // 2. Reject future dates relative to user's local today
  if (isFutureLocalDate(requestedDate, timezone)) {
    throw futureDate();
  }

  // 3. Reject dates before the habit existed (timezone-aware creation date check)
  const habitCreationLocalDate = getHabitCreationLocalDate(habit.createdAt, timezone);
  if (requestedDate < habitCreationLocalDate) {
    throw dateBeforeHabitCreation(habitCreationLocalDate);
  }

  // 4. Application-level duplicate check (fast path)
  const existing = await prisma.checkIn.findUnique({
    where: { habitId_localDate: { habitId, localDate: requestedDate } },
  });
  if (existing) {
    throw duplicateCheckIn(requestedDate);
  }

  // 5. Create the check-in
  //    checkedAtUtc = NOW (when the request was actually made)
  //    localDate    = the logical day the user is crediting
  try {
    const checkIn = await prisma.checkIn.create({
      data: {
        habitId,
        userId,
        checkedAtUtc: new Date(), // actual server UTC instant
        localDate: requestedDate,
      },
    });

    // Recompute streaks from the updated check-in history
    const allCheckIns = await prisma.checkIn.findMany({
      where: { habitId },
      select: { localDate: true },
      orderBy: { localDate: 'asc' },
    });

    const today = getCurrentLocalDate(timezone);
    const dates = allCheckIns.map((c: { localDate: string }) => c.localDate);
    const { currentStreak, longestStreak } = calculateStreaks(dates, today);

    return {
      checkIn: {
        id: checkIn.id,
        habitId: checkIn.habitId,
        localDate: checkIn.localDate,
        checkedAtUtc: checkIn.checkedAtUtc,
        createdAt: checkIn.createdAt,
      },
      streaks: { currentStreak, longestStreak },
    };
  } catch (err: unknown) {
    // Handle race-condition duplicate (DB unique constraint fires)
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: string }).code === 'P2002'
    ) {
      throw duplicateCheckIn(requestedDate);
    }
    throw err;
  }
}

/**
 * Returns check-in history for a habit. Enforces ownership.
 * Sorted newest-first by localDate.
 */
export async function getCheckInHistory(habitId: string, userId: string) {
  const habit = await prisma.habit.findFirst({
    where: { id: habitId, userId },
  });
  if (!habit) throw habitNotFound();

  const checkIns = await prisma.checkIn.findMany({
    where: { habitId },
    orderBy: { localDate: 'desc' },
    select: {
      id: true,
      localDate: true,
      checkedAtUtc: true,
      createdAt: true,
    },
  });

  return checkIns;
}

/**
 * Deletes a check-in by date. Enforces ownership of the habit.
 * After deletion, streaks are recalculated naturally on the next fetch.
 */
export async function deleteCheckIn(
  habitId: string,
  userId: string,
  localDate: string
) {
  // Verify habit ownership
  const habit = await prisma.habit.findFirst({
    where: { id: habitId, userId },
  });
  if (!habit) throw habitNotFound();

  await prisma.checkIn.deleteMany({
    where: { habitId, localDate },
  });
}
