/**
 * REWARD PIPELINE — the single coherent reward flow for Timberloop.
 *
 * One authoritative place that turns a settled action into its full cascade:
 *
 *   Action (session complete / tree plant / purchase / XP)
 *     ↓
 *   evaluateRewards()          — fire the relevant post-action hooks ONCE
 *     ↓
 *   checkAndUnlockAll()        — re-run achievement evaluation (idempotent)
 *     ↓
 *   notifyNewAchievements()    — surface newly-unlocked achievements
 *     ↓
 *   notifyRewardSummary()      — one human-readable reward notification
 *
 * Every store mutation that should contribute to progression calls one of the
 * trigger helpers here. Components never call achievement/notification logic
 * directly — that keeps the chain in one place and makes it impossible for a
 * UI shortcut to skip a reward or double-fire one.
 *
 * This module is pure coordination — it holds no state of its own.
 */
import { useAchievementsStore, ACHIEVEMENT_DEFS } from './achievementsStore.js'
import { useNotificationStore } from './notificationStore.js'

// ── Guards ─────────────────────────────────────────────────────────────────

/**
 * Run a full achievement + notification evaluation after a state change.
 *
 * Calling this after every store mutation is idempotent: achievements that are
 * already unlocked are skipped, and notifications only fire for NEW unlocks.
 */
export function evaluateAfterAction() {
  const newly = useAchievementsStore.getState().checkAndUnlock()
  if (newly.length) {
    useNotificationStore.getState().addNotification({
      type: 'success',
      title: 'Achievement unlocked',
      body: newly.length === 1
        ? `You earned “${titleFor(newly[0])}”.`
        : `You earned ${newly.length} achievements.`,
    })
  }
}

/** Resolve an achievement title for a notification body. */
function titleFor(id) {
  const found = ACHIEVEMENT_DEFS?.find((d) => d.id === id)
  return found ? found.title : id
}

/**
 * Notify the user of a single, concrete reward (session XP / tree planted).
 * Keeps tone consistent with the design language; no fabricated numbers.
 */
export function notifyRewardSummary({ xp = 0, tree = false, species = 'oak', minutes = 0 }) {
  const lines = []
  if (xp > 0) lines.push(`+${xp} XP`)
  if (tree) lines.push(`a ${species} tree was planted`)
  if (!lines.length) return
  useNotificationStore.getState().addNotification({
    type: 'success',
    title: 'Focus complete',
    body: `${lines.join(', ')}.${minutes ? ` ${minutes} min focused.` : ''}`,
  })
}

/**
 * Post-session pipeline. Called exactly once per completed session.
 * Combines reward summary + achievement evaluation + notification.
 */
export function afterSessionComplete({ xp = 0, species = 'oak', minutes = 0, plantedTree = false }) {
  notifyRewardSummary({ xp, tree: plantedTree, species, minutes })
  evaluateAfterAction('session')
}

/** Post-purchase pipeline. */
export function afterPurchase({ spent = 0 }) {
  useNotificationStore.getState().addNotification({
    type: 'success',
    title: 'Species unlocked',
    body: `You spent ${spent} XP to unlock a new species.`,
  })
  evaluateAfterAction('purchase')
}

/** Post-forest-action pipeline (tree planted / grown / removed). */
export function afterForestAction(reason = 'forest') {
  evaluateAfterAction(reason)
}

/** Public helper for pages that want to re-evaluate on hydration. */
export function evaluateOnHydration() {
  evaluateAfterAction('hydration')
}