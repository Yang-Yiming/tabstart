import { useLocalStorage } from '../../hooks/useLocalStorage'

export interface TopicData {
  [dateKey: string]: number
}

export interface ActivityStore {
  topics: string[]
  data: Record<string, TopicData>
  goals: Record<string, number>
}

export interface StreakStats {
  current: number
  best: number
  today: number
  losing: number
}

export const DEFAULT_ACTIVITY_TOPICS = ['论文', '代码']
export const ACTIVITY_STORAGE_KEY = 'homepage-heatmap'

export function addDays(date: Date, days: number) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

export function formatDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function createDefaultActivityStore(): ActivityStore {
  return {
    topics: DEFAULT_ACTIVITY_TOPICS,
    data: {},
    goals: {},
  }
}

export function useActivityStore() {
  return useLocalStorage<ActivityStore>(ACTIVITY_STORAGE_KEY, createDefaultActivityStore())
}

export function getTopicValue(store: ActivityStore, topic: string, date: Date) {
  return store.data[topic]?.[formatDateKey(date)] ?? 0
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/
const MS_PER_DAY = 86_400_000

function parseDateKeyToUtcDay(key: string): number | null {
  if (!DATE_KEY_RE.test(key)) return null
  const [year, month, day] = key.split('-').map(Number)
  const utcMs = Date.UTC(year, month - 1, day)
  const check = new Date(utcMs)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return utcMs / MS_PER_DAY
}

export function calculateStreakStats(topicData: TopicData = {}, goal = 1, today = new Date()): StreakStats {
  const effectiveGoal = Math.max(1, goal)
  const normalizedToday = new Date(today)
  normalizedToday.setHours(0, 0, 0, 0)
  const todayKey = formatDateKey(normalizedToday)
  const todayDay = parseDateKeyToUtcDay(todayKey)!

  const activeDays = Object.entries(topicData)
    .filter(([key, value]) => key <= todayKey && value >= effectiveGoal)
    .map(([key]) => parseDateKeyToUtcDay(key))
    .filter((day): day is number => day !== null && day <= todayDay)
    .sort((a, b) => a - b)

  let best = 0
  let run = 0
  let prevDay: number | null = null

  for (const day of activeDays) {
    if (prevDay === day) continue
    run = prevDay !== null && day === prevDay + 1 ? run + 1 : 1
    if (run > best) best = run
    prevDay = day
  }

  const lastActiveDay = activeDays.length > 0 ? activeDays[activeDays.length - 1] : null
  // Keep an active streak alive through today when yesterday met the goal.
  const current = lastActiveDay !== null && todayDay - lastActiveDay <= 1 ? run : 0
  const losing = lastActiveDay !== null ? todayDay - lastActiveDay : Infinity

  return {
    current,
    best,
    today: topicData[todayKey] ?? 0,
    losing,
  }
}
