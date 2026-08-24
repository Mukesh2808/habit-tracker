/**
 * streak.ts — Streak calculation logic
 *
 * Calculates currentStreak and longestStreak from an array of local calendar
 * date strings (YYYY-MM-DD). This is a pure function — no side effects,
 * no database calls, no timezone handling (caller must pass local dates).
 *
 * Streak conventions (documented in README):
 *   - Current streak: consecutive days ending today OR ending yesterday.
 *     If the user checked in today → streak includes today.
 *     If last check-in was yesterday → streak remains alive (not broken yet).
 *     If last check-in was 2+ days ago → currentStreak = 0.
 *   - Longest streak: longest consecutive sequence across all check-ins.
 *
 * We compare CALENDAR DAY adjacency — never millisecond differences.
 * This is correct across DST boundaries because Luxon's calendar diff
 * accounts for 23-hour and 25-hour days properly.
 */

import { calendarDaysBetween, getPreviousLocalDate } from './localDay';

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
}

/**
 * Calculate current and longest streaks from check-in dates.
 *
 * @param checkInDates  Array of YYYY-MM-DD strings (may be unsorted, may have dupes)
 * @param todayLocalDate  The user's current local date (YYYY-MM-DD) in their timezone
 */
export function calculateStreaks(
  checkInDates: string[],
  todayLocalDate: string
): StreakResult {
  if (checkInDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // 1. Deduplicate and sort chronologically
  const sorted = [...new Set(checkInDates)].sort();

  // 2. Calculate all consecutive runs to find longest
  let longestStreak = 1;
  let currentRun = 1;

  for (let i = 1; i < sorted.length; i++) {
    const diff = calendarDaysBetween(sorted[i - 1], sorted[i]);
    if (diff === 1) {
      // Consecutive calendar days — extend the current run
      currentRun++;
      longestStreak = Math.max(longestStreak, currentRun);
    } else if (diff === 0) {
      // Same day (duplicate after dedup shouldn't happen, but guard anyway)
    } else {
      // Gap detected — reset current run
      currentRun = 1;
    }
  }

  // 3. Determine current streak
  //    The streak is "alive" if the most recent check-in is today or yesterday.
  const mostRecent = sorted[sorted.length - 1];
  const yesterday = getPreviousLocalDate(todayLocalDate);

  let currentStreak = 0;
  if (mostRecent === todayLocalDate || mostRecent === yesterday) {
    // Walk backwards from the most recent entry to count the trailing run
    currentStreak = 1;
    for (let i = sorted.length - 2; i >= 0; i--) {
      const diff = calendarDaysBetween(sorted[i], sorted[i + 1]);
      if (diff === 1) {
        currentStreak++;
      } else {
        break;
      }
    }
  }

  return { currentStreak, longestStreak };
}
