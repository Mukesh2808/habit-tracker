# Walkthrough Script — Habit Tracker with Streaks

Use this script for a **5–10 minute Loom/Jam demo recording**.

---

## 0:00–1:00 — Introduction

> "This is a fullstack Habit Tracker built with React, TypeScript, Vite on the frontend and Node.js, Express, TypeScript, PostgreSQL with Prisma on the backend. The single most important requirement was that streak calculations must be based on the user's own local calendar day in their IANA timezone — not on elapsed 24-hour periods and not on UTC date."

Show the repo structure:
- `client/` — React frontend
- `server/` — Express backend
- `server/src/lib/localDay.ts` — timezone logic (point to this explicitly)
- `server/src/lib/streak.ts` — streak logic (point to this)

> "The frontend is just a UI layer. All business logic — streaks, timezone calculation, duplicate detection, future-date rejection — lives exclusively on the backend."

---

## 1:00–2:00 — Database

Open `server/prisma/schema.prisma`.

> "Three models. User has an IANA timezone field — that's the stored source of truth for all date calculations."

Point to the `CheckIn` model:

> "This is the key design decision: check-ins store two separate fields. `checkedAtUtc` — a full UTC timestamp that records exactly when the action was submitted. And `localDate` — a simple YYYY-MM-DD string that records **which calendar day receives streak credit**."

> "Why both? Because if I only stored the UTC timestamp, I'd have to derive the local date every time — and if the user ever changed timezone, historical calculations could give different answers. By storing `localDate` explicitly, the business meaning is preserved forever, independent of any future timezone changes."

Point to the unique constraint:

```prisma
@@unique([habitId, localDate])
```

> "This is a database-level uniqueness guarantee. The application also checks for duplicates first, but this constraint protects against concurrent requests that both pass the application check simultaneously."

---

## 2:00–4:00 — Local-Day Logic (Most Important)

Open `server/src/lib/localDay.ts`.

> "This file is the single source of truth for all timezone-aware business logic in the application. No controller or service is allowed to call `new Date().toISOString().slice(0, 10)` to derive a user's 'today'. That always gives the UTC calendar date."

Show `getCurrentLocalDate`:

```typescript
export function getCurrentLocalDate(timezone: string): string {
  return DateTime.now().setZone(timezone).toISODate()!;
}
```

> "This uses Luxon to convert the current instant into the user's timezone and derives their local calendar day. For a user in Asia/Kolkata at 00:15 IST — which is still 2026-08-24T18:45 UTC — this correctly returns 2026-08-25, their actual local day."

Show `utcInstantToLocalDate`:

```typescript
export function utcInstantToLocalDate(instant: Date | string, timezone: string): string {
  const dt = DateTime.fromISO(instant as string, { zone: 'utc' });
  return dt.setZone(timezone).toISODate()!;
}
```

> "This converts a UTC timestamp to the local calendar day. Let me show you the assignment's worked example."

Walk through the example:

```
2026-03-10T14:30Z  →  Asia/Kolkata  →  2026-03-10  ✓ day 1
2026-03-11T10:30Z  →  Asia/Kolkata  →  2026-03-11  ✓ day 2  (only 20 hours after day 1!)
2026-03-11T21:30Z  →  Asia/Kolkata  →  2026-03-12  ✓ day 3  (only 11 hours after day 2!)
2026-03-12T17:30Z  →  Asia/Kolkata  →  2026-03-12  ✗ DUPLICATE of day 3
```

> "Two check-ins can be only 20 hours apart but count as two different streak days. And another check-in only 11 hours later can count as yet another new day. What matters is the calendar day in the user's timezone, not elapsed hours."

Show `isFutureLocalDate`:

> "Future-date validation also uses this module. The backend independently calculates the user's current local date and rejects anything after it."

---

## 4:00–5:00 — Streak Algorithm

Open `server/src/lib/streak.ts`.

> "The streak calculation is a pure function. It takes an array of YYYY-MM-DD strings and today's local date. No database, no HTTP, no side effects. Easy to test."

Show `calculateStreaks`:

> "First we deduplicate and sort the dates. Then we scan for consecutive calendar-day gaps. The key helper is `calendarDaysBetween` from localDay.ts which uses Luxon's calendar diff — not millisecond subtraction."

> "Why does this matter? DST transitions make days 23 or 25 hours long. If I checked '86400000 ms between these two timestamps', I'd incorrectly break streaks on spring-forward nights. Calendar day comparison handles this correctly."

Show the current streak logic:

> "For current streak, I check if the most recent check-in is today or yesterday. If yesterday — the streak is still alive, not broken yet. This is the standard habit tracker convention. If the last check-in was 2+ days ago, current streak is zero."

> "Importantly, I never store currentStreak or longestStreak in the database as mutable counters. Every API call recomputes them from the actual check-in history. This means backfilling a historical date automatically updates both streaks without any additional logic."

---

## 5:00–7:00 — Application Demo

### Register

Go to http://localhost:5173/register

> "The timezone field uses `Intl.supportedValuesOf('timeZone')` to populate a complete list of valid IANA timezones. It pre-selects the browser's detected timezone but the user must explicitly confirm it."

Register with `Asia/Kolkata`.

### Login

> "Logging in gives us a JWT that contains userId and timezone — the backend doesn't need a DB query just to know the user's timezone on every request."

### Dashboard

> "The dashboard shows today's local date in the user's timezone, calculated on the backend. Each habit card shows current streak, longest streak, and completion status."

### Create a habit

Click **+ Add Habit** → create `Run`.

### Check in today

Click **✓ Check in today**.

> "Streak becomes 1. The backend determined today's date in Asia/Kolkata, stored both the UTC timestamp and the localDate."

### Try duplicate

Click **✓ Check in today** again.

> "Backend rejects with DUPLICATE_CHECKIN: 'A check-in already exists for this habit on 2026-08-24.'"

### Try future date

In the backfill field, enter tomorrow's date.

> "Backend rejects with FUTURE_DATE: 'You cannot check in for a future date.'"

### Backfill

Enter a previous valid date (e.g. 2026-08-22 or 2026-08-23).

> "Streak recalculates automatically from the updated check-in history."

### History

Click **▼ Show history** to see all check-ins with their local dates and recorded times.

---

## 7:00–8:00 — Validation and Security

Open `server/src/middleware/auth.ts`:
> "Every habit and check-in route is behind this JWT verification middleware. The payload is attached to req.user."

Open `server/src/services/checkInService.ts`:
> "The validation pipeline: ownership check first — unauthorized access returns 404, not 403, to avoid revealing resource existence. Then future date, then before-creation date, then application-level duplicate, then database write with the DB unique constraint as final safety net."

Open `server/src/errors/AppError.ts`:
> "All errors are typed AppError instances with a code and message. The global error handler formats them consistently and never exposes stack traces or database internals."

Open `server/src/validators/authValidators.ts`:
> "Zod schemas validate all incoming request payloads. The timezone schema uses Luxon to verify it's a real IANA timezone — we can't just accept any string."

---

## 8:00–9:00 — Tests

Run tests:

```bash
cd server && npx vitest run
```

> "55 tests, all passing."

Show `server/src/tests/localDay.test.ts`:
- UTC→local conversion
- The assignment's full Asia/Kolkata worked example
- EST timezone (January, before DST)
- `isValidIanaTimezone` validation

Show `server/src/tests/streak.test.ts`:
- All 6 current/longest streak scenarios
- Backfill test (bridges a gap)
- DST spring-forward test (2026-03-07 and 2026-03-08 remain consecutive)
- DST fall-back test (2026-10-31 and 2026-11-01 remain consecutive)
- Full assignment worked example

> "The DST tests demonstrate that the algorithm operates on calendar dates. March 7 and March 8 are adjacent calendar days in America/New_York — even though March 8 is only 23 hours long due to the spring-forward. The streak algorithm sees diff = 1, not 23h < 24h."

---

## 9:00–10:00 — Tradeoffs and Wrap-up

> "I kept the scope tight to the assignment requirements. Streaks are computed dynamically rather than cached — a perfectly reasonable tradeoff for this scale. The JWT is stored in localStorage for simplicity; HttpOnly cookies would be better for production XSS protection. No rate limiting, no email verification, no refresh tokens — all reasonable to omit for a 5–8 hour assignment."

> "The most important thing I wanted to demonstrate is the clean separation of timezone logic into one isolated, well-documented module — localDay.ts — that everything else depends on but nothing else duplicates. This makes the codebase easy to audit, test, and explain."

---

*Demo complete.*
