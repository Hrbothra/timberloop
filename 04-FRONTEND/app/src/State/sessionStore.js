import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useForestStore } from './forestStore.js'
import { useShopStore } from './shopStore.js'
import { useStatsStore } from './statsStore.js'
import { useUserStore } from './userStore.js'
import { afterSessionComplete } from './rewardPipeline.js'
import {
  registerServerSession,
  syncCompleteSession,
  syncPlantTree,
  syncFailSession,
  refreshBalances,
  refreshStats,
} from './serverSync.js'
import {
  SESSION_STATUS,
  MIN_DURATION_MIN,
  MAX_DURATION_MIN,
  DEFAULT_DURATION_MIN,
  FOCUS_POLICY,
  rewardEligibilityFor,
} from './domain.js'

// Re-export the shared session constants so pages can import them from the
// session store (single obvious import point).
export { SESSION_STATUS, MIN_DURATION_MIN, MAX_DURATION_MIN, DEFAULT_DURATION_MIN, FOCUS_POLICY }

/** Journey rewards — recognition tiers for lifetime completed sessions. */
export const JOURNEY_MILESTONES = Object.freeze([
  { at: 1, name: 'First Sprout', reward: 'Journey badge' },
  { at: 5, name: 'Grove Starter', reward: 'Bronze Grove badge' },
  { at: 10, name: 'Deep Root', reward: 'Silver Grove badge' },
  { at: 25, name: 'Forest Keeper', reward: 'Golden Grove badge' },
  { at: 50, name: 'Timberloop Legend', reward: 'Legendary Grove badge' },
])

/**
 * Session store — the core focus mechanic.
 *
 * Mirrors focus.js: a session has duration, active/paused states, a pause
 * policy (max 1 pause, 60s limit), and produces a reward + forest consequence
 * on completion. Browser visibility is informational and never fails a session.
 *
 * Pre-backend this runs locally; shapes match what the focus API would return.
 * The duration preference is persisted.
 */
export const useSessionStore = create(
  persist(
    (set, get) => ({
      status: SESSION_STATUS.IDLE,
      durationMinutes: DEFAULT_DURATION_MIN,
      secondsRemaining: DEFAULT_DURATION_MIN * 60,
      secondsElapsed: 0, // active focus seconds
      pauseCount: 0,
      sessionSpecies: 'oak', // which tree is being planted this session
      intent: 'Deep work', // activity label for this focus block
      /** Server-side session id when the backend is reachable (null offline). */
      serverSessionId: null,
      _intervalId: null,
      _startedAt: null,
      /** {xp, cosmetics, species, treePlanted} — captured on completion for the
       *  reward-feedback UI (SessionPage). Reset on each new session. */
      _lastReward: null,

      setDuration: (min) => {
        const n = Number(min)
        if (!Number.isFinite(n)) return
        const clamped = Math.max(MIN_DURATION_MIN, Math.min(MAX_DURATION_MIN, Math.round(n)))
        set({
          durationMinutes: clamped,
          secondsRemaining: clamped * 60,
          secondsElapsed: 0,
          pauseCount: 0,
          status: SESSION_STATUS.IDLE,
          _intervalId: null,
          _lastReward: null,
          serverSessionId: null,
        })
      },

      setSessionSpecies: (speciesId) => set({ sessionSpecies: speciesId }),
      setIntent: (intent) => set({ intent: String(intent || '').trim().slice(0, 80) || 'Deep work' }),
      /** Drive the displayed countdown from the wall clock so it stays accurate
       * across tab throttling and backgrounding (see SessionPage tick effect). */
      setSecondsRemaining: (n) =>
        set({ secondsRemaining: Math.max(0, Math.round(Number(n) || 0)) }),

      startSession: () => {
        const { durationMinutes, intent, _intervalId } = get()
        if (_intervalId) return
        if (typeof document === 'undefined') return
        const safeMinutes = Math.max(MIN_DURATION_MIN, Math.min(MAX_DURATION_MIN, Math.round(Number(durationMinutes) || DEFAULT_DURATION_MIN)))
        const total = safeMinutes * 60
        document.addEventListener('visibilitychange', _onVisibility)

        const id = setInterval(() => get()._tick(), 1000)
        set({
          status: SESSION_STATUS.RUNNING,
          secondsRemaining: total,
          secondsElapsed: 0,
          pauseCount: 0,
          _intervalId: id,
          _startedAt: new Date().toISOString(),
          serverSessionId: null,
          _lastReward: null,
        })
        useUserStore.getState().ensureJoined()

        // Back the session with the server when reachable, so completion and
        // rewards are verified server-side (see syncCompleteSession).
        registerServerSession(durationMinutes, { intent, mode: 'pomodoro' }).then((serverId) => {
          if (!serverId) return
          const s = get()
          // Only attach while this same session is still live.
          if (s.status === SESSION_STATUS.RUNNING || s.status === SESSION_STATUS.PAUSED) {
            set({ serverSessionId: serverId })
          }
        })
      },

      pauseSession: () => {
        const { status, _intervalId } = get()
        if (status !== SESSION_STATUS.RUNNING) return
        _clearVisibilityTimer()
        if (_intervalId) clearInterval(_intervalId)
        set({ status: SESSION_STATUS.PAUSED, _intervalId: null })
      },

      resumeSession: () => {
        const { status, secondsRemaining, pauseCount } = get()
        if (status !== SESSION_STATUS.PAUSED) return
        if (secondsRemaining <= 0) return

        // Enforce the pause policy from focus.js (max 1 pause).
        if (pauseCount >= FOCUS_POLICY.maxPauseCount) {
          set({ status: SESSION_STATUS.FAILED })
          return
        }

        document.addEventListener('visibilitychange', _onVisibility)
        const id = setInterval(() => get()._tick(), 1000)
        set({ status: SESSION_STATUS.RUNNING, pauseCount: pauseCount + 1, _intervalId: id })
      },

      failSession: () => {
        const { _intervalId, durationMinutes, secondsElapsed, _startedAt, serverSessionId } = get()
        _clearVisibilityTimer()
        if (_intervalId) clearInterval(_intervalId)
        document.removeEventListener('visibilitychange', _onVisibility)
        set({ status: SESSION_STATUS.FAILED, _intervalId: null })

        // Record the abandonment (partial time counts toward history).
        if (_startedAt && secondsElapsed > 0) {
          const minutes = Math.floor(secondsElapsed / 60)
          useStatsStore.getState().recordSession({
            id: _startedAt,
            outcome: 'failed',
            minutes,
            durationMinutes,
            startedAt: _startedAt,
          })
        }

        // Tell the backend too, so the abandoned session is closed server-side.
        if (serverSessionId) {
          syncFailSession({ sessionId: serverSessionId, activeFocusSeconds: secondsElapsed }).then(() => refreshStats())
        }
      },

      resetSession: () => {
        const { durationMinutes, _intervalId } = get()
        _clearVisibilityTimer()
        if (_intervalId) clearInterval(_intervalId)
        document.removeEventListener('visibilitychange', _onVisibility)
        set({
          status: SESSION_STATUS.IDLE,
          secondsRemaining: durationMinutes * 60,
          secondsElapsed: 0,
          pauseCount: 0,
          _intervalId: null,
          _startedAt: null,
          _lastReward: null,
          serverSessionId: null,
        })
      },

      /**
       * Reattach this timer to a session the server already knows about
       * (used after a refresh so the countdown survives a reload).
       */
      attachServerSession: ({ sessionId, secondsRemaining, requestedSeconds, startedAt, status, intentServer }) => {
        const { _intervalId } = get()
        _clearVisibilityTimer()
        if (_intervalId) clearInterval(_intervalId)
        const remaining = Math.max(0, Math.round(Number(secondsRemaining) || 0))
        const total = Number(requestedSeconds) || remaining || DEFAULT_DURATION_MIN * 60
        // A paused server session must come back paused, not silently running.
        const paused = status === 'paused'
        set({
          status: paused ? SESSION_STATUS.PAUSED : SESSION_STATUS.RUNNING,
          serverSessionId: sessionId,
          durationMinutes: Math.max(1, Math.round(total / 60)),
          secondsRemaining: remaining,
          secondsElapsed: Math.max(0, total - remaining),
          _startedAt: startedAt || new Date().toISOString(),
          ...(intentServer ? { intent: String(intentServer).slice(0, 80) } : {}),
        })
        if (remaining <= 0) {
          get()._complete()
          return
        }
        if (paused) return
        if (typeof document === 'undefined') return
        document.addEventListener('visibilitychange', _onVisibility)
        const id = setInterval(() => get()._tick(), 1000)
        set({ _intervalId: id })
      },

      /** Drop a server-tracked session the backend no longer considers active. */
      discardActiveSession: () => {
        const { _intervalId, durationMinutes } = get()
        _clearVisibilityTimer()
        if (_intervalId) clearInterval(_intervalId)
        document.removeEventListener('visibilitychange', _onVisibility)
        set({
          status: SESSION_STATUS.IDLE,
          secondsRemaining: (durationMinutes || DEFAULT_DURATION_MIN) * 60,
          secondsElapsed: 0,
          pauseCount: 0,
          _intervalId: null,
          _startedAt: null,
          serverSessionId: null,
        })
      },

      _tick: () => {
        const { secondsRemaining, secondsElapsed, status } = get()
        if (status !== SESSION_STATUS.RUNNING) return
        if (!Number.isFinite(secondsRemaining) || !Number.isFinite(secondsElapsed)) {
          // Corrupt persisted state: end the session rather than loop forever.
          get().resetSession()
          return
        }
        if (secondsRemaining <= 0) {
          get()._complete()
          return
        }
        set({
          secondsRemaining: secondsRemaining - 1,
          secondsElapsed: secondsElapsed + 1,
        })
      },

      _complete: () => {
        const current = get()
        // Idempotent: a late tick or a reattach must not settle the same
        // session twice (double XP / duplicate trees).
        if (current.status !== SESSION_STATUS.RUNNING && current.status !== SESSION_STATUS.PAUSED) return
        const { _intervalId, durationMinutes, secondsElapsed, _startedAt, sessionSpecies, serverSessionId } = current
        _clearVisibilityTimer()
        if (_intervalId) clearInterval(_intervalId)
        document.removeEventListener('visibilitychange', _onVisibility)
        const requestedSeconds = durationMinutes * 60
        const reward = rewardEligibilityFor(secondsElapsed, requestedSeconds)
        const species = sessionSpecies || 'oak'
        const outcome = reward.eligibility === 'full' ? 'completed' : reward.eligibility === 'partial' ? 'partial' : 'failed'

        set({ status: SESSION_STATUS.COMPLETED, _intervalId: null })

        // Grant the local reward economy immediately for instant feedback. When
        // the server is reachable it settles the session and the authoritative
        // balances replace these optimistic values below.
        useShopStore.getState().applyReward({ xp: reward.xp, cosmeticCurrency: reward.cosmeticCurrency })

        // Plant the tree (completed → 'small' life-stage).
        const planted = useForestStore.getState().addTree({
          outcome,
          focusMinutes: durationMinutes,
          species,
        })

        // Record the completed session in history.
        if (_startedAt) {
          useStatsStore.getState().recordSession({
            id: _startedAt,
            outcome,
            minutes: Math.floor(secondsElapsed / 60),
            durationMinutes,
            startedAt: _startedAt,
          })
        }

        // Journey rewards: milestone badges for lifetime completed sessions.
        const completedCount = useStatsStore.getState().sessions.length
        const milestone = JOURNEY_MILESTONES.find((m) => m.at === completedCount) || null
        const next = JOURNEY_MILESTONES.find((m) => m.at > completedCount) || null

        // Capture the reward for the feedback UI before firing the pipeline.
        set({
          _lastReward: {
            xp: reward.xp,
            cosmetics: reward.cosmeticCurrency,
            species,
            intent: current.intent || 'Deep work',
            treePlanted: reward.eligibility !== 'none',
            treeId: planted?.id,
            minutes: Math.floor(secondsElapsed / 60),
            journey: { count: completedCount, milestone, next },
          },
        })

        // The single coherent post-completion cascade: reward notification +
        // achievement evaluation + achievement notification.
        afterSessionComplete({
          xp: reward.xp,
          species,
          minutes: Math.floor(secondsElapsed / 60),
          plantedTree: reward.eligibility !== 'none',
        })

        // Server-authoritative settle (fire-and-forget). The client only ever
        // reaches _complete() by running the timer to zero, so the claimed
        // active seconds are the requested seconds; the server independently
        // clamps that against real wall-clock time.
        if (serverSessionId) {
          ;(async () => {
            await syncCompleteSession({ sessionId: serverSessionId, activeFocusSeconds: requestedSeconds })
            if (reward.eligibility !== 'none') {
              await syncPlantTree({
                speciesId: species,
                outcome,
                focusMinutes: durationMinutes,
                sessionId: serverSessionId,
              })
            }
            await refreshBalances()
            await refreshStats()
          })()
        }
      },
    }),
    {
      name: 'ff-session-prefs',
      // Persist the whole live session (not just the duration) so a page refresh
      // no longer wipes an in-progress focus session.
      partialize: (s) => ({
        durationMinutes: s.durationMinutes,
        status: s.status,
        secondsRemaining: s.secondsRemaining,
        secondsElapsed: s.secondsElapsed,
        pauseCount: s.pauseCount,
        sessionSpecies: s.sessionSpecies,
        intent: s.intent,
        serverSessionId: s.serverSessionId,
        _startedAt: s._startedAt,
      }),
      // A restored RUNNING session re-attaches its interval so the countdown
      // continues after a reload. Deferred to a microtask because this runs
      // while the store is still being constructed.
      onRehydrateStorage: () => (state) => {
        if (!state) return
        // Sanitise corrupt persisted numbers so a bad localStorage entry cannot
        // produce NaN timers or a session that never ends.
        const sanitise = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback)
        state.durationMinutes = Math.max(MIN_DURATION_MIN, Math.min(MAX_DURATION_MIN, sanitise(state.durationMinutes, DEFAULT_DURATION_MIN)))
        state.secondsRemaining = Math.max(0, Math.round(sanitise(state.secondsRemaining, state.durationMinutes * 60)))
        state.secondsElapsed = Math.max(0, Math.round(sanitise(state.secondsElapsed, 0)))
        state.pauseCount = Math.max(0, Math.round(sanitise(state.pauseCount, 0)))
        if (state.status !== SESSION_STATUS.RUNNING) return
        if (typeof document === 'undefined') return
        setTimeout(() => {
          if (useSessionStore.getState().status !== SESSION_STATUS.RUNNING) return
          if (useSessionStore.getState()._intervalId) return
          document.addEventListener('visibilitychange', _onVisibility)
          const id = setInterval(() => useSessionStore.getState()._tick(), 1000)
          useSessionStore.setState({ _intervalId: id })
        }, 0)
      },
    },
  ),
)

// Progress fraction (0–1) — derived, not stored.
export function sessionProgress(secondsRemaining, durationMinutes) {
  const total = Math.max(1, Number.isFinite(Number(durationMinutes)) ? Number(durationMinutes) * 60 : 0)
  const remaining = Number.isFinite(Number(secondsRemaining)) ? Math.max(0, Number(secondsRemaining)) : 0
  return Math.max(0, Math.min(1, 1 - remaining / total))
}

// ── Visibility handling ──────────────────────────────────────────────────
// Browser visibility is handled by the active-session monitor; the legacy
// store listeners remain no-ops to avoid changing session state on tab changes.
function _clearVisibilityTimer() {}
function _onVisibility() {}
