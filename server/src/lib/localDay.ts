/**
 * localDay.ts — Timezone-aware date utilities
 *
 * ALL timezone-sensitive business logic lives HERE and nowhere else.
 * No controller, service, or route handler should call `new Date()` to
 * derive a "today" value for business rules, or slice an ISO string for
 * a local date. All such logic goes through this module.
 *
 * ─── Why UTC timestamps alone are insufficient ───────────────────────────────
 *
 * Consider a user in Asia/Kolkata (UTC+05:30):
 *
 *   new Date().toISOString() at 00:15 IST on Aug 25
 *   → "2026-08-24T18:45:00Z"   ← still Aug 24 in UTC!
 *
 * Slicing that ISO string gives "2026-08-24" — but the user's calendar day
 * is "2026-08-25". Streak logic using the UTC date would be WRONG for this
 * user for the first 5h30m of every calendar day.
 *
 * ─── Why not millisecond differences for streaks ─────────────────────────────
 *
 * DST transitions make days 23 or 25 hours long.
 * "Did 86400000 ms pass?" is the WRONG question.
 * "Are these two calendar dates adjacent?" is the RIGHT question.
 * We use Luxon's calendar diff which handles DST correctly.
 *
 * ─── Library choice: Luxon ───────────────────────────────────────────────────
 * DateTime.now().setZone(tz) converts the current instant to the user's zone
 * and derives the local calendar date. This is unambiguous and DST-safe.
 */

import { DateTime } from 'luxon';

/** Strict YYYY-MM-DD pattern */
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns the user's current local calendar date as YYYY-MM-DD.
 * This is the authoritative "today" for all business logic.
 *
 * @example
 *   // User in Asia/Kolkata at 2026-08-24T18:45:00Z
 *   getCurrentLocalDate("Asia/Kolkata") // → "2026-08-24"
 *   // Same instant, UTC "today":
 *   new Date().toISOString().slice(0,10) // → "2026-08-24" (WRONG for next 5h30m)
 */
export function getCurrentLocalDate(timezone: string): string {
  return DateTime.now().setZone(timezone).toISODate()!;
}

/**
 * Converts a UTC instant (JS Date or ISO string) to the local calendar day
 * in the specified IANA timezone.
 *
 * This is used to determine which local day a check-in counts toward when
 * storing the localDate alongside the checkedAtUtc timestamp.
 *
 * @example
 *   utcInstantToLocalDate(new Date("2026-03-11T21:30:00Z"), "Asia/Kolkata")
 *   // → "2026-03-12"  (21:30 UTC = 03:00 IST next day)
 */
export function utcInstantToLocalDate(
  instant: Date | string,
  timezone: string
): string {
  const dt =
    typeof instant === 'string'
      ? DateTime.fromISO(instant, { zone: 'utc' })
      : DateTime.fromJSDate(instant, { zone: 'utc' });
  return dt.setZone(timezone).toISODate()!;
}

/**
 * Returns true if the given YYYY-MM-DD date is strictly after the user's
 * current local date in their timezone.
 */
export function isFutureLocalDate(
  localDate: string,
  timezone: string
): boolean {
  const today = getCurrentLocalDate(timezone);
  return localDate > today; // lexicographic comparison is correct for YYYY-MM-DD
}

/**
 * Validates that a string is in strict YYYY-MM-DD format and represents
 * a real calendar date (e.g. not 2026-02-30).
 */
export function validateDateFormat(date: string): boolean {
  if (!DATE_REGEX.test(date)) return false;
  const dt = DateTime.fromISO(date);
  return dt.isValid;
}

/**
 * Returns the date string for the calendar day before the given YYYY-MM-DD.
 * Used internally by streak calculation and validation.
 */
export function getPreviousLocalDate(date: string): string {
  return DateTime.fromISO(date).minus({ days: 1 }).toISODate()!;
}

/**
 * Returns the date string for the calendar day after the given YYYY-MM-DD.
 */
export function getNextLocalDate(date: string): string {
  return DateTime.fromISO(date).plus({ days: 1 }).toISODate()!;
}

/**
 * Checks whether a timezone string is a valid IANA timezone recognized by Luxon.
 *
 * Used at registration time to prevent storing a timezone that would later break
 * all local-day calculations for that user.
 */
export function isValidIanaTimezone(timezone: string): boolean {
  if (!timezone || typeof timezone !== 'string') return false;
  const dt = DateTime.now().setZone(timezone);
  return dt.isValid && dt.zoneName !== null;
}

/**
 * Returns the number of whole calendar days between two YYYY-MM-DD strings.
 * Positive means b is after a.
 *
 * Uses Luxon's diff in 'days' on calendar dates — NOT millisecond arithmetic.
 * This correctly handles DST transitions (23-hour and 25-hour days).
 */
export function calendarDaysBetween(a: string, b: string): number {
  const dateA = DateTime.fromISO(a);
  const dateB = DateTime.fromISO(b);
  return Math.round(dateB.diff(dateA, 'days').days);
}
