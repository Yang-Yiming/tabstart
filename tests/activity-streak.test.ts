import { describe, expect, test } from 'bun:test'
import { msUntilNextMidnight } from '../src/hooks/useTodayKey'
import { calculateStreakStats } from '../src/plugins/_shared/activity'

describe('calculateStreakStats', () => {
  const today = new Date(2026, 3, 10) // 2026-04-10 (local)

  test('returns empty stats when there is no activity', () => {
    expect(calculateStreakStats({}, 1, today)).toEqual({
      current: 0,
      best: 0,
      today: 0,
      losing: Infinity,
    })
  })

  test('does not loop infinitely when only future dates exist', () => {
    const stats = calculateStreakStats(
      {
        '2026-04-11': 3,
        '2026-04-12': 5,
      },
      1,
      today,
    )
    expect(stats).toEqual({
      current: 0,
      best: 0,
      today: 0,
      losing: Infinity,
    })
  })

  test('ignores future dates when computing current, best, and losing streaks', () => {
    const stats = calculateStreakStats(
      {
        '2026-04-09': 1,
        '2026-04-10': 1,
        '2026-04-11': 1,
        '2026-04-12': 1,
        '2026-04-13': 1,
      },
      1,
      today,
    )
    expect(stats).toEqual({
      current: 2,
      best: 2,
      today: 1,
      losing: 0,
    })
  })

  test('keeps an active streak alive when yesterday met the goal and today has not yet', () => {
    const stats = calculateStreakStats(
      {
        '2026-04-07': 2,
        '2026-04-08': 3,
        '2026-04-09': 2,
        '2026-04-10': 1,
      },
      2,
      today,
    )
    expect(stats).toEqual({
      current: 3,
      best: 3,
      today: 1,
      losing: 1,
    })
  })

  test('breaks current streak after missing both yesterday and today while preserving best', () => {
    const stats = calculateStreakStats(
      {
        '2026-04-01': 1,
        '2026-04-02': 1,
        '2026-04-03': 1,
        '2026-04-04': 1,
        '2026-04-08': 1,
      },
      1,
      today,
    )
    expect(stats).toEqual({
      current: 0,
      best: 4,
      today: 0,
      losing: 2,
    })
  })

  test('computes losing streak in O(1) even for very old activity', () => {
    const stats = calculateStreakStats({ '2020-04-10': 1 }, 1, today)
    expect(stats.current).toBe(0)
    expect(stats.best).toBe(1)
    expect(stats.today).toBe(0)
    expect(stats.losing).toBe(2191)
  })

  test('handles leap day and year boundary streaks accurately', () => {
    expect(
      calculateStreakStats(
        {
          '2024-02-28': 1,
          '2024-02-29': 1,
          '2024-03-01': 1,
        },
        1,
        new Date(2024, 2, 1),
      ),
    ).toEqual({
      current: 3,
      best: 3,
      today: 1,
      losing: 0,
    })

    expect(
      calculateStreakStats(
        {
          '2025-12-31': 1,
          '2026-01-01': 1,
        },
        1,
        new Date(2026, 0, 1),
      ),
    ).toEqual({
      current: 2,
      best: 2,
      today: 1,
      losing: 0,
    })
  })

  test('clamps non-positive goals to 1 and ignores malformed date keys', () => {
    const stats = calculateStreakStats(
      {
        'not-a-date': 10,
        '2026-02-31': 10,
        '': 10,
        '2026-04-10': 1,
      },
      0,
      today,
    )
    expect(stats).toEqual({
      current: 1,
      best: 1,
      today: 1,
      losing: 0,
    })
  })
})

describe('msUntilNextMidnight', () => {
  test('calculates remaining milliseconds until local midnight', () => {
    const nearMidnight = new Date(2026, 3, 10, 23, 59, 30, 0)
    expect(msUntilNextMidnight(nearMidnight)).toBe(30_000)

    const yearEnd = new Date(2026, 11, 31, 23, 0, 0, 0)
    expect(msUntilNextMidnight(yearEnd)).toBe(3_600_000)
  })
})
