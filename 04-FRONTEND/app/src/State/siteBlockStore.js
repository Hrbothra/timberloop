import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from './api.js'
import { normalizeHost, hostMatches, isHostBlocked } from './siteRules.js'

export { normalizeHost, hostMatches, isHostBlocked }

/**
 * SITE BLOCK / ALLOW — websites for focus sessions.
 *
 * Two modes, matching how people actually think about it:
 *   'block' — the listed sites are blocked, everything else is allowed.
 *   'allow' — only the listed sites are allowed, everything else is blocked.
 *
 * Matching is done on hostnames (never full URLs) so a rule survives paths,
 * query strings and subdomain changes. Persisted locally and synced with
 * the backend for cross-device support.
 */

export const BLOCK_MODES = Object.freeze([
  {
    id: 'block',
    label: 'Block websites',
    hint: 'Allow the whole web, except the sites you list.',
  },
  {
    id: 'allow',
    label: 'Allow only websites',
    hint: 'Block the whole web, except the sites you list.',
  },
])

export const BLOCK_MODE_IDS = BLOCK_MODES.map((m) => m.id)

/** Sites that are distracting by default — still just suggestions. */
export const SUGGESTED_SITES = Object.freeze([
  'youtube.com',
  'x.com',
  'instagram.com',
  'reddit.com',
  'tiktok.com',
  'netflix.com',
  'facebook.com',
  'twitch.tv',
])

const MAX_SITES = 200

export const useSiteBlockStore = create(
  persist(
    (set, get) => ({
      enabled: false,
      mode: 'block',
      /** Only enforced while a focus session is running. */
      onlyDuringSessions: true,
      blockedSites: [],
      allowedSites: [],

      /** Load config from backend (called on auth). */
      loadFromServer: async () => {
        const res = await api.monkMode()
        if (!res.ok || !res.data?.config) return false
        const { enabled, mode, onlyDuringSessions, blockedDomains, allowedDomains } = res.data.config
        set({
          enabled: Boolean(enabled),
          mode: BLOCK_MODE_IDS.includes(mode) ? mode : 'block',
          onlyDuringSessions: onlyDuringSessions !== undefined ? Boolean(onlyDuringSessions) : true,
          blockedSites: blockedDomains || [],
          allowedSites: allowedDomains || [],
        })
        return true
      },

      /** Save config to backend. */
      saveToServer: async (focusSessionId = null) => {
        const { enabled, mode, onlyDuringSessions, blockedSites, allowedSites } = get()
        const res = await api.updateMonkMode({
          enabled,
          mode,
          onlyDuringSessions,
          blockedDomains: blockedSites,
          allowedDomains: allowedSites,
          focusSessionId,
        })
        return res
      },

      setEnabled: (enabled) => set({ enabled: Boolean(enabled) }),
      setMode: (mode) => set({ mode: BLOCK_MODE_IDS.includes(mode) ? mode : 'block' }),
      setOnlyDuringSessions: (value) => set({ onlyDuringSessions: Boolean(value) }),

      /**
       * Add a site to the current mode's list.
       * Returns the stored hostname, or '' when the input was invalid or already present.
       */
      addSite: (input) => {
        const host = normalizeHost(input)
        if (!host) return ''
        const { mode, blockedSites, allowedSites } = get()
        const sites = mode === 'block' ? blockedSites : allowedSites
        if (sites.some((existing) => existing === host)) return ''
        if (sites.length >= MAX_SITES) return ''
        if (mode === 'block') {
          set({ blockedSites: [...blockedSites, host].sort() })
        } else {
          set({ allowedSites: [...allowedSites, host].sort() })
        }
        return host
      },

      removeSite: (host) =>
        set((state) => ({
          blockedSites: state.blockedSites.filter((site) => site !== host),
          allowedSites: state.allowedSites.filter((site) => site !== host),
        })),

      /** Replace the blocked sites list from a list of raw inputs. */
      setBlockedSites: (inputs) => {
        const next = [...new Set((Array.isArray(inputs) ? inputs : []).map(normalizeHost).filter(Boolean))]
        set({ blockedSites: next.slice(0, MAX_SITES).sort() })
      },

      /** Replace the allowed sites list from a list of raw inputs. */
      setAllowedSites: (inputs) => {
        const next = [...new Set((Array.isArray(inputs) ? inputs : []).map(normalizeHost).filter(Boolean))]
        set({ allowedSites: next.slice(0, MAX_SITES).sort() })
      },

      /** Replace both lists (for server sync). */
      setSites: ({ blocked, allowed }) => {
        set({
          blockedSites: (blocked || []).slice(0, MAX_SITES).sort(),
          allowedSites: (allowed || []).slice(0, MAX_SITES).sort(),
        })
      },

      clearSites: () => set({ blockedSites: [], allowedSites: [] }),

      /** Get the sites for the current mode. */
      getCurrentSites: () => {
        const { mode, blockedSites, allowedSites } = get()
        return mode === 'block' ? blockedSites : allowedSites
      },

      /** Add a suggestion to the current mode's list. */
      addSuggestion: (host) => {
        const { mode } = get()
        if (mode === 'block') {
          get().addSite(host)
        } else {
          get().addSite(host) // adds to allowedSites
        }
      },
    }),
    {
      name: 'ff-site-block-v2',
      partialize: (s) => ({
        enabled: s.enabled,
        mode: s.mode,
        onlyDuringSessions: s.onlyDuringSessions,
        blockedSites: s.blockedSites,
        allowedSites: s.allowedSites,
      }),
      migrate: (persisted) => {
        // Migrate from v1 (single sites array) to v2 (blockedSites + allowedSites)
        if (persisted && 'sites' in persisted && !('blockedSites' in persisted)) {
          return {
            ...persisted,
            blockedSites: persisted.sites || [],
            allowedSites: [],
          }
        }
        return persisted
      },
    }
  )
)

/** Snapshot for the desktop shell, which cannot read React state. */
export function getSiteBlockConfig() {
  const { enabled, mode, onlyDuringSessions, blockedSites, allowedSites } = useSiteBlockStore.getState()
  return { enabled, mode, onlyDuringSessions, blockedDomains: blockedSites, allowedDomains: allowedSites }
}