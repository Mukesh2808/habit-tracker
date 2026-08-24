# Habit Tracker with Streaks

A fullstack take-home assignment demonstrating timezone-aware daily habit tracking with server-side streak calculations.

> **The implementation is production-minded but intentionally scoped to the requirements of the take-home assignment.**

---

## Tech Stack

| Area | Technology |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, React Router v7, TanStack Query |
| **Backend** | Node.js, TypeScript, Express |
| **Database** | PostgreSQL 16, Prisma ORM |
| **Validation** | Zod |
| **Auth** | JWT + bcrypt (12 salt rounds) |
| **Timezone/Date** | Luxon |
| **Testing** | Vitest |
| **Dev infra** | Docker Compose (PostgreSQL) |

---

## Project Structure

```
habit-tracker/
  client/               # React + Vite frontend
    src/
      api/              # Axios API layer (auth.ts, habits.ts, client.ts)
      components/       # HabitCard, HabitFormModal, ProtectedRoute
      context/          # AuthContext (JWT storage)
      pages/            # LoginPage, RegisterPage, DashboardPage
      types/            # Shared TypeScript types
      utils/            # helpers.ts (error parsing, date formatting)
      App.tsx
      main.tsx
  server/               # Express + Prisma backend
    src/
      controllers/      # Thin HTTP handlers (auth, habit, checkIn)
      routes/           # authRoutes, habitRoutes
      middleware/       # auth (JWT), errorHandler, validate (Zod)
      services/         # authService, habitService, checkInService
      lib/
        localDay.ts     # ← ALL timezone logic lives here
        streak.ts       # ← ALL streak logic lives here
        prisma.ts       # Singleton Prisma client
      validators/       # Zod schemas for auth, habits, checkIns
      errors/           # AppError class + factory functions
      tests/            # localDay.test.ts, streak.test.ts
      app.ts            # Express app setup
      server.ts         # Entry point
    prisma/
      schema.prisma
      migrations/
  docker-compose.yml    # PostgreSQL service
  package.json          # npm workspaces
  README.md
  WALKTHROUGH.md
```

---

## Timezone and Local-Day Design

**This is the most important part of the implementation.**

### Why UTC timestamps alone are insufficient

Consider a user in `Asia/Kolkata` (UTC+05:30):

```
new Date().toISOString()  →  "2026-08-24T18:45:00Z"   // UTC date = Aug 24
// But in Kolkata, at 00:15 IST on Aug 25:
new Date().toISOString()  →  "2026-08-24T18:45:00Z"   // Still UTC Aug 24!
// The user's calendar day is Aug 25, but UTC says Aug 24.
// Any streak logic based on the UTC date would be WRONG for 5.5 hours every day.
```

Using `new Date().toISOString().slice(0, 10)` returns the **UTC calendar date**, not the user's local calendar date. For users in positive-offset timezones, this would advance their "today" by the UTC rollover, potentially rejecting valid check-ins or incorrectly continuing streaks.

### How this implementation handles it

**1. Each user has an IANA timezone** stored on their account:

```json
{ "timezone": "Asia/Kolkata" }
```

**2. The backend is the authoritative source of all local-day calculations.**

All timezone logic is isolated in a single file: `server/src/lib/localDay.ts`

Key utilities:
- `getCurrentLocalDate(timezone)` — user's current local calendar day
- `utcInstantToLocalDate(instant, timezone)` — converts UTC timestamp to local calendar day
- `isFutureLocalDate(date, timezone)` — validates against user's local today
- `isValidIanaTimezone(timezone)` — validates IANA zone at signup

**3. Check-ins store two separate values:**

```prisma
checkedAtUtc  DateTime  // when the check-in was recorded
localDate     String    // which calendar day receives credit (YYYY-MM-DD)
```

This separation is deliberate:
- `checkedAtUtc` preserves the audit timestamp of when the action was taken
- `localDate` preserves the business meaning of which day receives streak credit
- Even for backfilled check-ins, `checkedAtUtc` = the actual submission instant (not a fabricated timestamp), while `localDate` = the historical day being credited
- Deriving `localDate` repeatedly from a timestamp would be fragile if the user's timezone ever changed

**4. The assignment's worked example (Asia/Kolkata):**

| UTC instant | Local time | Local day | Consecutive? |
|---|---|---|---|
| 2026-03-10T14:30Z | 2026-03-10 20:00 IST | 2026-03-10 | ✓ day 1 |
| 2026-03-11T10:30Z | 2026-03-11 16:00 IST | 2026-03-11 | ✓ day 2 (only 20h gap!) |
| 2026-03-11T21:30Z | 2026-03-12 03:00 IST | 2026-03-12 | ✓ day 3 (only 11h gap!) |
| 2026-03-12T17:30Z | 2026-03-12 23:00 IST | 2026-03-12 | ✗ DUPLICATE |

The 4th check-in is rejected because 2026-03-12 already has a check-in — even though only 20 hours have passed since the 3rd.

**5. Why not millisecond differences for streak calculation?**

DST transitions make some days 23 hours and others 25 hours long. Comparing elapsed milliseconds against `86400000` (24h) is incorrect around DST boundaries.

Instead, `server/src/lib/streak.ts` compares adjacent `YYYY-MM-DD` strings using Luxon's calendar diff:

```typescript
calendarDaysBetween("2026-03-07", "2026-03-08")  // → 1 (even if only 23h elapsed)
calendarDaysBetween("2026-11-01", "2026-11-02")  // → 1 (even if 25h elapsed)
```

---

## Streak Rules

### `currentStreak`

> The number of consecutive logged local days ending **today** or **yesterday**.

- If checked in today → streak includes today
- If last check-in was yesterday → streak is still alive (not yet broken)
- If last check-in was 2+ days ago → `currentStreak = 0`

Rationale: A user who checked in at 23:58 yesterday should not lose their streak because it's now 00:01.

### `longestStreak`

> The longest consecutive sequence of local calendar days in the habit's entire check-in history.

### Streaks are computed on-the-fly

Streaks are **never stored** as mutable counters. Every request computes them from the actual check-in history. This means:

- Backfilling a historical date **automatically** updates all streaks
- No risk of counter drift or desynchronization
- The algorithm is stateless and easy to test independently

---

## Backfill Behavior

Users can check in for any previous date, subject to:
1. Date must not be in the future (validated against user's local today)
2. Date must not be before the habit's local creation day

When a date is backfilled, streak recalculation happens automatically on the next `GET /api/habits` call.

---

## Habit Creation Date Validation

When a user tries to check in for a date before the habit existed:

```
Habit created at: 2026-08-10T23:30:00Z
User timezone:    Asia/Kolkata (UTC+05:30)
Local creation:   2026-08-11 (05:00 IST next day)
```

Any check-in for `2026-08-10` would be rejected with `DATE_BEFORE_HABIT_CREATION`.

This logic lives in `habitService.ts` via `getHabitCreationLocalDate()` which calls `utcInstantToLocalDate()` from `localDay.ts`.

---

## Authentication

- **Registration**: Email, password (min 8 chars, bcrypt with 12 salt rounds), IANA timezone
- **Login**: Verifies credentials, returns JWT (7-day expiry)
- **JWT payload**: `{ userId, timezone }` — timezone is included so middleware can use it without a DB query per request
- **Storage**: Token stored in `localStorage` (acknowledged limitation — `HttpOnly` cookies would be better for XSS protection in a full production deployment)
- **Ownership**: Every habit and check-in route verifies `userId` from JWT matches the resource owner. Unauthorized access returns `404 Habit not found` (not `403`) to avoid leaking resource existence

---

## Database Design

```
User ─── has many ──→ Habit ─── has many ──→ CheckIn
User ─── has many ──────────────────────────→ CheckIn (denormalized userId)
```

### Key constraint

```prisma
@@unique([habitId, localDate])
```

This database-level uniqueness guarantee prevents duplicate check-ins for the same habit + local calendar day even under concurrent requests. Application-level validation runs first (fast path), with the DB constraint as a safety net.

---

## API Overview

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Register new user |
| POST | `/api/auth/login` | — | Login, get JWT |
| GET | `/api/habits` | ✓ | List habits with streak data |
| POST | `/api/habits` | ✓ | Create habit |
| GET | `/api/habits/:id` | ✓ | Get single habit |
| PATCH | `/api/habits/:id` | ✓ | Update habit |
| DELETE | `/api/habits/:id` | ✓ | Delete habit |
| POST | `/api/habits/:id/check-ins` | ✓ | Create check-in (today or backfill) |
| GET | `/api/habits/:id/check-ins` | ✓ | Check-in history |
| DELETE | `/api/habits/:id/check-ins/:date` | ✓ | Delete a check-in |

### Error format

```json
{
  "error": {
    "code": "DUPLICATE_CHECKIN",
    "message": "A check-in already exists for this habit on 2026-08-24."
  }
}
```

Error codes: `VALIDATION_ERROR`, `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `USER_ALREADY_EXISTS`, `HABIT_NOT_FOUND`, `FUTURE_DATE`, `DATE_BEFORE_HABIT_CREATION`, `DUPLICATE_CHECKIN`, `INTERNAL_ERROR`

---

## Setup

### Prerequisites

- Node.js 20+
- Docker Desktop (for PostgreSQL)

### 1. Clone and install

```bash
git clone <repository-url>
cd habit-tracker
npm install
```

### 2. Start PostgreSQL

```bash
docker compose up -d
```

### 3. Configure environment

```bash
cp server/.env.example server/.env
# Edit server/.env if needed (defaults work with docker-compose.yml)
```

### 4. Run database migration

```bash
cd server
npx prisma migrate dev --name init
cd ..
```

### 5. Start development servers

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3001
- Health check: http://localhost:3001/api/health

---

## Environment Variables

`server/.env.example`:

```env
DATABASE_URL="postgresql://habit_user:habit_pass@localhost:5432/habit_tracker"
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_EXPIRES_IN="7d"
PORT=3001
NODE_ENV=development
CLIENT_URL="http://localhost:5173"
```

---

## Running Tests

```bash
npm run test
# or from server/ directly:
cd server && npx vitest run
```

### Tests covered

| Test | File |
|---|---|
| UTC→local conversion (Asia/Kolkata) | `localDay.test.ts` |
| Assignment's worked Asia/Kolkata example | `localDay.test.ts` |
| Timezone validation (IANA vs invalid) | `localDay.test.ts` |
| Future date detection | `localDay.test.ts` |
| DST boundary: spring-forward (America/New_York) | `localDay.test.ts` |
| DST boundary: fall-back (America/New_York) | `localDay.test.ts` |
| Longest streak with gap | `streak.test.ts` |
| Current streak ending today | `streak.test.ts` |
| Current streak ending yesterday | `streak.test.ts` |
| Dead current streak | `streak.test.ts` |
| Backfill recalculates streaks | `streak.test.ts` |
| DST-spanning streak remains intact | `streak.test.ts` |
| Assignment's full worked example | `streak.test.ts` |

---

## Build

```bash
npm run build          # builds both client and server
```

---

## Tradeoffs and Decisions

| Decision | Rationale |
|---|---|
| Streaks computed on-the-fly | Avoids counter drift from backfills; simpler correctness guarantee |
| `localDate` as `String` not `DateTime @db.Date` | Avoids JS Date UTC-conversion confusion; calendar semantics are explicit |
| `userId` denormalized on `CheckIn` | Enables ownership checks without joining `Habit` table every time |
| JWT in `localStorage` | Simpler for this scope; `HttpOnly` cookies would be better for XSS in production |
| No refresh tokens | Out of scope for 5–8 hour assignment |
| No pagination on history | Dataset is small in demo context |
| No email verification | Out of scope |
| No rate limiting | Out of scope |
| bcrypt over argon2 | Simpler setup; both are industry-standard |
