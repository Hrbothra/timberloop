import { levelFromXp } from '../State/achievementsStore.js'

const LEVEL_TITLES = [
  { level: 1, minXp: 0, title: 'Seedling' },
  { level: 2, minXp: 300, title: 'Sprout' },
  { level: 3, minXp: 600, title: 'Sapling' },
  { level: 4, minXp: 1000, title: 'Young Tree' },
  { level: 5, minXp: 1500, title: 'Mature Tree' },
  { level: 6, minXp: 2100, title: 'Ancient Oak' },
  { level: 7, minXp: 2800, title: 'Forest Elder' },
]

function minXpForLevel(level) {
  const entry = LEVEL_TITLES.find((l) => l.level === level)
  if (entry) return entry.minXp
  return 2800 + Math.max(0, level - 7) * 800
}

function titleForLevel(level) {
  const entry = LEVEL_TITLES.find((l) => l.level === level)
  if (entry) return entry.title
  return `Forest Elder ${level - 6}`
}

/**
 * Derive level, title, next-tier XP, and 0..1 progress from total XP.
 * Single source of truth used by Dashboard, Account, and UserProfile.
 */
export function getLevelDetails(xp = 0) {
  const safeXp = Number.isFinite(Number(xp)) && Number(xp) > 0 ? Number(xp) : 0
  const level = levelFromXp(safeXp)
  const currentMin = minXpForLevel(level)
  const nextLevel = level + 1
  const nextXp = minXpForLevel(nextLevel)
  const span = Math.max(1, nextXp - currentMin)
  return {
    level,
    xp: currentMin,
    title: titleForLevel(level),
    nextLevel,
    nextXp,
    nextTitle: titleForLevel(nextLevel),
    progress: Math.max(0, Math.min(1, (safeXp - currentMin) / span)),
  }
}

/** Local YYYY-MM-DD key for a Date or ISO timestamp. */
export function localDayKey(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Consecutive calendar days with at least one completed session (anchored to today or yesterday).
 */
export function computeStreak(sessions = []) {
  if (!Array.isArray(sessions) || sessions.length === 0) return 0
  const completed = sessions.filter((s) => !s?.outcome || s.outcome === 'completed')
  const days = [...new Set(completed.map((s) => localDayKey(s.startedAt || s.started_at)).filter(Boolean))]
    .sort()
    .reverse()
  if (days.length === 0) return 0

  const today = localDayKey(new Date())
  const yesterday = localDayKey(new Date(Date.now() - 86400000))
  if (days[0] !== today && days[0] !== yesterday) return 0

  let streak = 1
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(`${days[i - 1]}T00:00:00`)
    const cur = new Date(`${days[i]}T00:00:00`)
    if (Math.round((prev - cur) / 86400000) === 1) streak += 1
    else break
  }
  return streak
}

/** Total completed minutes recorded today (local time). */
export function getTodayMinutes(sessions = []) {
  const today = localDayKey(new Date())
  return sessions.reduce((sum, s) => {
    if (s?.outcome && s.outcome !== 'completed') return sum
    if (localDayKey(s?.startedAt || s?.started_at) !== today) return sum
    const mins = Number(s?.minutes ?? (s?.active_focus_seconds ? s.active_focus_seconds / 60 : 0))
    return sum + (Number.isFinite(mins) && mins > 0 ? mins : 0)
  }, 0)
}

/** Filter session records by window ('7d' | '30d' | 'all'). */
export function filterSessionsByRange(sessions = [], range = 'all') {
  if (!Array.isArray(sessions) || range === 'all') return sessions
  const days = range === '7d' ? 7 : 30
  const cutoff = Date.now() - days * 86400000
  return sessions.filter((s) => {
    const ts = new Date(s?.startedAt || s?.started_at).getTime()
    return Number.isFinite(ts) && ts >= cutoff
  })
}

/** Format ELO rating into tier metadata. */
export function formatRating(rating = 1000) {
  const r = Number(rating) || 1000
  if (r >= 1500) return { tier: 'Diamond', color: 'text-info', icon: '◆' }
  if (r >= 1300) return { tier: 'Platinum', color: 'text-primary-600 dark:text-primary-300', icon: '◇' }
  if (r >= 1100) return { tier: 'Gold', color: 'text-accent-600 dark:text-accent-300', icon: '★' }
  if (r >= 900) return { tier: 'Silver', color: 'text-muted', icon: '☆' }
  return { tier: 'Bronze', color: 'text-accent-700 dark:text-accent-400', icon: '◆' }
}
