import { describe, expect, test } from 'bun:test'
import { getNextToggleState, POMODORO_MODES } from '../src/plugins/pomodoro/usePomodoro'
import {
  dateFromKey,
  formatDateLabel,
  moveTodoItemToHorizon,
  type TodoItem,
} from '../src/plugins/todo/todo'

describe('getNextToggleState (Pomodoro)', () => {
  test('pauses a running timer without losing remaining seconds', () => {
    expect(getNextToggleState({ mode: 'work', secondsLeft: 420, running: true })).toEqual({
      mode: 'work',
      secondsLeft: 420,
      running: false,
    })
  })

  test('resumes a paused timer when seconds remain', () => {
    expect(getNextToggleState({ mode: 'work', secondsLeft: 420, running: false })).toEqual({
      mode: 'work',
      secondsLeft: 420,
      running: true,
    })
  })

  test('restarts the current mode duration when toggled at 00:00', () => {
    expect(getNextToggleState({ mode: 'work', secondsLeft: 0, running: false })).toEqual({
      mode: 'work',
      secondsLeft: POMODORO_MODES.work,
      running: true,
    })
    expect(getNextToggleState({ mode: 'break', secondsLeft: 0, running: false })).toEqual({
      mode: 'break',
      secondsLeft: POMODORO_MODES.break,
      running: true,
    })
    expect(getNextToggleState({ mode: 'work', secondsLeft: -5, running: false })).toEqual({
      mode: 'work',
      secondsLeft: POMODORO_MODES.work,
      running: true,
    })
  })
})

describe('moveTodoItemToHorizon', () => {
  const baseItems: TodoItem[] = [
    {
      id: 'daily-1',
      title: 'Overdue daily task',
      horizon: 'daily',
      scheduledDate: '2026-04-08',
      recurrence: 'none',
      parentId: 'goal-1',
      createdAt: '2026-04-08T08:00:00.000Z',
    },
    {
      id: 'daily-2',
      title: 'Daily recurring',
      horizon: 'daily',
      scheduledDate: '2026-04-10',
      recurrence: 'daily',
      completedDates: ['2026-04-10'],
      parentId: 'goal-1',
      createdAt: '2026-04-09T08:00:00.000Z',
    },
    {
      id: 'weekly-1',
      title: 'Weekly task',
      horizon: 'weekly',
      recurrence: 'none',
      createdAt: '2026-04-01T08:00:00.000Z',
    },
    {
      id: 'goal-1',
      title: 'Ship release',
      horizon: 'goal',
      recurrence: 'none',
      createdAt: '2026-03-01T08:00:00.000Z',
    },
  ]

  test('moves a weekly item into daily and stamps scheduledDate', () => {
    const next = moveTodoItemToHorizon(baseItems, 'weekly-1', 'daily', '2026-04-10', 'daily-2')
    expect(next.map((item) => item.id)).toEqual(['daily-1', 'weekly-1', 'daily-2', 'goal-1'])
    const moved = next.find((item) => item.id === 'weekly-1')
    expect(moved?.horizon).toBe('daily')
    expect(moved?.scheduledDate).toBe('2026-04-10')
  })

  test('moves a daily item into weekly and clears scheduledDate', () => {
    const next = moveTodoItemToHorizon(baseItems, 'daily-1', 'weekly')
    const moved = next.find((item) => item.id === 'daily-1')
    expect(moved?.horizon).toBe('weekly')
    expect(moved?.scheduledDate).toBeUndefined()
    expect(moved?.parentId).toBe('goal-1')
    expect(next[next.length - 1].id).toBe('daily-1')
  })

  test('moves a recurring daily item into goal and clears daily/recurring fields', () => {
    const next = moveTodoItemToHorizon(baseItems, 'daily-2', 'goal', undefined, 'goal-1')
    const moved = next.find((item) => item.id === 'daily-2')
    expect(moved).toMatchObject({
      id: 'daily-2',
      horizon: 'goal',
      recurrence: 'none',
      scheduledDate: undefined,
      parentId: undefined,
      completedDates: undefined,
    })
  })

  test('preserves scheduledDate and fields when reordering within the same horizon', () => {
    const next = moveTodoItemToHorizon(baseItems, 'daily-1', 'daily', '2026-04-10')
    const moved = next.find((item) => item.id === 'daily-1')
    expect(moved?.scheduledDate).toBe('2026-04-08')
    expect(moved?.parentId).toBe('goal-1')
  })

  test('returns original array when dragged id does not exist', () => {
    expect(moveTodoItemToHorizon(baseItems, 'missing', 'weekly')).toBe(baseItems)
  })
})

describe('formatDateLabel', () => {
  test('formats Today and Tomorrow relative to the provided reference day', () => {
    const today = dateFromKey('2026-04-10')
    expect(formatDateLabel(dateFromKey('2026-04-10'), today)).toBe('Today')
    expect(formatDateLabel(dateFromKey('2026-04-11'), today)).toBe('Tomorrow')
    expect(formatDateLabel(dateFromKey('2026-04-11'), dateFromKey('2026-04-11'))).toBe('Today')
  })
})
