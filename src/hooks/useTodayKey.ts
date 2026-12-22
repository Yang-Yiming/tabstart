import { useEffect, useState } from 'react'
import { formatDateKey } from '../plugins/_shared/activity'

/** Milliseconds from `now` until the next local midnight (00:00:00.000). */
export function msUntilNextMidnight(now = new Date()): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0,
  )
  return Math.max(0, nextMidnight.getTime() - now.getTime())
}

/**
 * Current local calendar day as `YYYY-MM-DD`, updated automatically at local
 * midnight and when the tab returns to visibility after sleep/throttling.
 */
export function useTodayKey(): string {
  const [todayKey, setTodayKey] = useState(() => formatDateKey(new Date()))

  useEffect(() => {
    let timerId: number | null = null

    const syncAndSchedule = () => {
      const now = new Date()
      const nextKey = formatDateKey(now)
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey))

      if (timerId !== null) window.clearTimeout(timerId)
      // Buffer slightly past midnight so an early timer wakeup never spins.
      const delay = Math.max(1000, msUntilNextMidnight(now) + 50)
      timerId = window.setTimeout(syncAndSchedule, delay)
    }

    const onVisibilityChange = () => {
      if (!document.hidden) syncAndSchedule()
    }

    syncAndSchedule()
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      if (timerId !== null) window.clearTimeout(timerId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  return todayKey
}
