import { describe, expect, test } from 'vitest';
import { dayStreak } from '@/core/lib/utils';

const today = '2026-03-10';

describe('dayStreak', () => {
  test('is empty without days', () => {
    expect(dayStreak([], today)).toEqual({ current: 0, best: 0 });
  });

  test('counts consecutive days up to today, in any order and repeated', () => {
    const days = ['2026-03-09', '2026-03-10', '2026-03-08', '2026-03-09'];
    expect(dayStreak(days, today)).toEqual({ current: 3, best: 3 });
  });

  test('stays alive when today is not played yet', () => {
    expect(dayStreak(['2026-03-08', '2026-03-09'], today)).toEqual({
      current: 2,
      best: 2,
    });
  });

  test('is broken by a missed day but keeps the best run', () => {
    const days = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-07'];
    expect(dayStreak(days, today)).toEqual({ current: 0, best: 3 });
    expect(dayStreak([...days, '2026-03-09'], today)).toEqual({
      current: 1,
      best: 3,
    });
  });

  test('runs across months and years', () => {
    const days = ['2025-12-31', '2026-01-01', '2026-01-02'];
    expect(dayStreak(days, '2026-01-02')).toEqual({ current: 3, best: 3 });
  });
});
