## Summary

Implemented a fullstack Habit Tracker with timezone-aware daily check-ins and server-side streak calculations as a take-home coding assignment.

### Features implemented

- User registration and login with JWT authentication
- IANA timezone stored per user account
- Full habit CRUD (create, read, update, delete)
- Today check-in with one click
- Historical backfill with date picker
- Duplicate local-day protection (application + database level)
- Future-date protection (validated against user's local timezone)
- Date-before-habit-creation protection (timezone-aware)
- Server-side current streak and longest streak calculations
- Check-in history per habit
- Responsive React dashboard
- 55 automated unit tests

---

## Timezone / Local-Day Design

The core architectural decision is that **all timezone-aware logic lives in one isolated module**: `server/src/lib/localDay.ts`.

Each check-in stores two separate values:

| Field | Purpose |
|---|---|
| `checkedAtUtc` | Exact UTC timestamp of submission (audit record) |
| `localDate` | Calendar day receiving streak credit (YYYY-MM-DD) |

This separation is critical because `checkedAtUtc` and `localDate` can represent different calendar days. A user in Asia/Kolkata submitting a check-in at 2026-03-11T21:30Z is still on 2026-03-12 locally (03:00 IST). The `localDate` correctly stores `2026-03-12`.

Streak calculations compare adjacent calendar date strings using Luxon's calendar-aware diff, not millisecond arithmetic. This correctly handles DST transitions (23-hour and 25-hour days).

---

## Database Design

**User** → many **Habits** → many **CheckIns**

```prisma
@@unique([habitId, localDate])  // database-level duplicate protection
```

The `userId` is denormalized onto `CheckIn` for fast ownership checks without joining `Habit` every time.

---

## Testing

55 unit tests across two files:

- `server/src/tests/localDay.test.ts` — UTC→local conversion, Asia/Kolkata example, timezone validation, EST date boundary, DST spring-forward and fall-back
- `server/src/tests/streak.test.ts` — all 6 streak scenarios, backfill, full assignment example, DST-spanning streak

All 55 tests pass.

---

## Key Technical Decisions

1. **Streaks computed on-the-fly** from check-in history — no mutable counter in DB, backfill works automatically
2. **`localDate` as String (`YYYY-MM-DD`)** not a DB Date type — avoids JS Date UTC-conversion confusion, calendar semantics explicit
3. **`userId` denormalized on CheckIn** — fast authorization without extra join
4. **Timezone in JWT payload** — backend doesn't need DB query per request to know user's timezone
5. **`localDate` always stored by backend** — frontend never determines the local day

---

## Tradeoffs (Intentional Scope Limits)

- JWT in localStorage (acknowledged; HttpOnly cookies better for production XSS protection)
- No refresh tokens
- No email verification
- No rate limiting
- No pagination on history
- No timezone-update support for historical recalculation
- No CI/CD pipeline

---

## Screenshots

Add screenshots of:
1. Register page (timezone selector)
2. Dashboard with habit cards showing streaks
3. Check-in validation error (duplicate)
4. Check-in validation error (future date)
5. History expanded on a habit card

---

## How to Run

```bash
git clone <repo>
cd habit-tracker
npm install
docker compose up -d
cp server/.env.example server/.env
cd server && npx prisma migrate dev --name init && cd ..
npm run dev
```

Tests: `npm run test`
Build: `npm run build`
