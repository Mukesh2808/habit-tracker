/**
 * Tests for server/src/lib/streak.ts
 *
 * Covers all required test cases from the assignment:
 *  - Test 3: Longest streak with gap
 *  - Test 4: Current streak ending today
 *  - Test 5: Current streak ending yesterday
 *  - Test 6: Dead current streak
 *  - Test 7: Backfill recalculates longest streak
 *  - Edge cases: empty, single entry, unsorted input, duplicate entries
 */

import { describe, it, expect } from 'vitest';
import { calculateStreaks } from '../lib/streak';

// ─── Test 3: Longest streak ───────────────────────────────────────────────────

describe('longestStreak', () => {
  it('Test 3: 5-date set with gap → longestStreak = 3', () => {
    // 2026-08-01, 02, 03 = 3 consecutive; then 05, 06 = 2 consecutive
    const dates = [
      '2026-08-01',
      '2026-08-02',
      '2026-08-03',
      '2026-08-05',
      '2026-08-06',
    ];
    const { longestStreak } = calculateStreaks(dates, '2026-08-24');
    expect(longestStreak).toBe(3);
  });

  it('all consecutive dates → longest = total count', () => {
    const dates = ['2026-08-20', '2026-08-21', '2026-08-22', '2026-08-23', '2026-08-24'];
    const { longestStreak } = calculateStreaks(dates, '2026-08-24');
    expect(longestStreak).toBe(5);
  });

  it('no consecutive dates → longest = 1', () => {
    const dates = ['2026-08-01', '2026-08-03', '2026-08-05'];
    const { longestStreak } = calculateStreaks(dates, '2026-08-24');
    expect(longestStreak).toBe(1);
  });

  it('empty input → longest = 0', () => {
    const { longestStreak } = calculateStreaks([], '2026-08-24');
    expect(longestStreak).toBe(0);
  });

  it('single date → longest = 1', () => {
    const { longestStreak } = calculateStreaks(['2026-08-24'], '2026-08-24');
    expect(longestStreak).toBe(1);
  });

  it('handles unsorted input correctly', () => {
    const dates = ['2026-08-03', '2026-08-01', '2026-08-05', '2026-08-02'];
    const { longestStreak } = calculateStreaks(dates, '2026-08-24');
    expect(longestStreak).toBe(3); // 01, 02, 03
  });

  it('handles duplicate dates defensively', () => {
    const dates = ['2026-08-01', '2026-08-01', '2026-08-02', '2026-08-03'];
    const { longestStreak } = calculateStreaks(dates, '2026-08-24');
    expect(longestStreak).toBe(3);
  });
});

// ─── Test 4: Current streak ending today ─────────────────────────────────────

describe('currentStreak — today', () => {
  it('Test 4: checked in today → currentStreak = 3', () => {
    const dates = ['2026-08-22', '2026-08-23', '2026-08-24'];
    const { currentStreak } = calculateStreaks(dates, '2026-08-24');
    expect(currentStreak).toBe(3);
  });

  it('checked in today with gap before → only recent run counts', () => {
    // Gap at Aug 20 breaks the run; Aug 22-24 = 3
    const dates = ['2026-08-19', '2026-08-22', '2026-08-23', '2026-08-24'];
    const { currentStreak } = calculateStreaks(dates, '2026-08-24');
    expect(currentStreak).toBe(3);
  });

  it('only today → currentStreak = 1', () => {
    const { currentStreak } = calculateStreaks(['2026-08-24'], '2026-08-24');
    expect(currentStreak).toBe(1);
  });
});

// ─── Test 5: Current streak ending yesterday ─────────────────────────────────

describe('currentStreak — yesterday', () => {
  it('Test 5: last check-in yesterday → currentStreak = 3', () => {
    // Today is Aug 24; last check-in was Aug 23
    const dates = ['2026-08-21', '2026-08-22', '2026-08-23'];
    const { currentStreak } = calculateStreaks(dates, '2026-08-24');
    expect(currentStreak).toBe(3);
  });

  it('only yesterday → currentStreak = 1', () => {
    const { currentStreak } = calculateStreaks(['2026-08-23'], '2026-08-24');
    expect(currentStreak).toBe(1);
  });
});

// ─── Test 6: Dead current streak ─────────────────────────────────────────────

describe('currentStreak — dead', () => {
  it('Test 6: last check-in 2+ days ago → currentStreak = 0', () => {
    // Today is Aug 24; last was Aug 22
    const dates = ['2026-08-20', '2026-08-21', '2026-08-22'];
    const { currentStreak } = calculateStreaks(dates, '2026-08-24');
    expect(currentStreak).toBe(0);
  });

  it('no check-ins → currentStreak = 0', () => {
    const { currentStreak } = calculateStreaks([], '2026-08-24');
    expect(currentStreak).toBe(0);
  });

  it('last check-in was a week ago → currentStreak = 0', () => {
    const dates = ['2026-08-10', '2026-08-11', '2026-08-12'];
    const { currentStreak } = calculateStreaks(dates, '2026-08-24');
    expect(currentStreak).toBe(0);
  });
});

// ─── Test 7: Backfill ─────────────────────────────────────────────────────────

describe('backfill recalculates streaks', () => {
  it('Test 7: backfilling the gap turns 2 streaks into 1 streak of 4', () => {
    // Initial: 01, 02, 04 → longestStreak = 2
    const before = ['2026-08-01', '2026-08-02', '2026-08-04'];
    expect(calculateStreaks(before, '2026-08-24').longestStreak).toBe(2);

    // After backfilling 03: 01, 02, 03, 04 → longestStreak = 4
    const after = ['2026-08-01', '2026-08-02', '2026-08-03', '2026-08-04'];
    expect(calculateStreaks(after, '2026-08-24').longestStreak).toBe(4);
  });

  it('backfill that bridges two separate runs', () => {
    // Before: 1,2 | gap | 4,5  → longest = 2
    const before = [
      '2026-08-01', '2026-08-02',
      '2026-08-04', '2026-08-05',
    ];
    expect(calculateStreaks(before, '2026-08-24').longestStreak).toBe(2);

    // Backfill 3: 1,2,3,4,5 → longest = 5
    const after = [
      '2026-08-01', '2026-08-02', '2026-08-03',
      '2026-08-04', '2026-08-05',
    ];
    expect(calculateStreaks(after, '2026-08-24').longestStreak).toBe(5);
  });
});

// ─── DST BONUS: America/New_York ─────────────────────────────────────────────

describe('DST-safe streak calculation', () => {
  /**
   * Spring forward: America/New_York on 2026-03-08 at 02:00 → 03:00.
   * The calendar day 2026-03-08 is only 23 hours long.
   * Our streak algorithm works on calendar dates, so 2026-03-07 and
   * 2026-03-08 must still be consecutive (diff = 1 calendar day).
   */
  it('DST spring-forward: 2026-03-07 and 2026-03-08 are consecutive', () => {
    const dates = ['2026-03-07', '2026-03-08'];
    // Today is some future date so both are in the past
    const { currentStreak, longestStreak } = calculateStreaks(dates, '2026-08-24');
    // Both should be consecutive regardless of 23h elapsed
    expect(longestStreak).toBe(2);
    expect(currentStreak).toBe(0); // too far in the past
  });

  /**
   * Fall back: America/New_York on 2026-11-01 at 02:00 → 01:00.
   * The calendar day 2026-11-01 is 25 hours long.
   * Streak must still see 2026-10-31 and 2026-11-01 as consecutive.
   */
  it('DST fall-back: 2026-10-31 and 2026-11-01 are consecutive', () => {
    const dates = ['2026-10-31', '2026-11-01'];
    const { longestStreak } = calculateStreaks(dates, '2026-11-01');
    expect(longestStreak).toBe(2);
  });

  it('a streak spanning the spring-forward DST boundary remains intact', () => {
    // 7 consecutive days through the spring-forward on March 8
    const dates = [
      '2026-03-05', '2026-03-06', '2026-03-07',
      '2026-03-08', '2026-03-09', '2026-03-10', '2026-03-11',
    ];
    const { longestStreak } = calculateStreaks(dates, '2026-08-24');
    expect(longestStreak).toBe(7);
  });
});

// ─── Assignment example: final streak check ───────────────────────────────────

describe('Assignment worked example — streak values', () => {
  it('3 unique local days from 4 check-ins → longestStreak = 3', () => {
    // From the assignment: A=Mar10, B=Mar11, C=Mar12, D=Mar12(dup)
    // After dedup: Mar10, Mar11, Mar12 → streak of 3
    const uniqueLocalDays = ['2026-03-10', '2026-03-11', '2026-03-12'];
    const today = '2026-08-24'; // future date so currentStreak = 0
    const { longestStreak, currentStreak } = calculateStreaks(uniqueLocalDays, today);
    expect(longestStreak).toBe(3);
    expect(currentStreak).toBe(0);
  });
});
