import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { parseSpotifyLink } from '../Services/spotify.js'

/**
 * Focus-sound preferences.
 *
 * Built-in focus audio is intentionally neutral (generated noise / silence) —
 * no bundled or third-party playlists. Anything else is attached by the user,
 * either as a direct audio URL or a local file (files are session-only).
 */
export const BUILTIN_TRACKS = [
  {
    id: 'focus-noise',
    name: 'Warm brown noise',
    kind: 'noise',
    preset: 'brown',
    description: 'Deep low-end rumble generated on your device',
  },
  {
    id: 'soft-rain',
    name: 'Soft rainfall',
    kind: 'noise',
    preset: 'rain',
    description: 'Filtered pink-noise rain texture, offline',
  },
  {
    id: 'forest-drone',
    name: 'Canopy harmonic drone',
    kind: 'noise',
    preset: 'drone',
    description: 'Calm warm triad pad tuned for reading & deep work',
  },
  {
    id: 'silence',
    name: 'Silence',
    kind: 'silence',
    description: 'No audio',
  },
]

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `track-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

export const useMusicStore = create(
  persist(
    (set, get) => ({
      selectedId: 'focus-noise',
      volume: 0.45,
      /** User-attached audio URLs. Local files never persist (blob URLs are
       *  scoped to the tab) and live in MusicPlayer's component state. */
      customTracks: [],
      /** User-supplied Spotify embed (playlist/album/track/episode/show/artist). */
      spotify: null,

      selectTrack: (id) => set({ selectedId: id }),

      setSpotify: (input) => {
        const parsed = parseSpotifyLink(input)
        if (!parsed) {
          return {
            ok: false,
            error: 'Paste a Spotify playlist, album, track, episode, show, or artist link.',
          }
        }
        set({ spotify: parsed })
        return { ok: true, spotify: parsed }
      },

      clearSpotify: () => set({ spotify: null }),

      setVolume: (value) => {
        const n = Number(value)
        if (!Number.isFinite(n)) return
        set({ volume: Math.max(0, Math.min(1, n)) })
      },

      addTrack: ({ name, url }) => {
        const trimmed = String(url || '').trim()
        if (!/^https?:\/\//i.test(trimmed)) {
          return { ok: false, error: 'Use a direct http(s) audio link.' }
        }
        const track = {
          id: newId(),
          name: String(name || '').trim() || trimmed.split('/').pop()?.split('?')[0] || 'Custom track',
          url: trimmed,
          kind: 'url',
        }
        set({ customTracks: [...get().customTracks, track], selectedId: track.id })
        return { ok: true, track }
      },

      removeTrack: (id) => {
        const { customTracks, selectedId } = get()
        set({
          customTracks: customTracks.filter((t) => t.id !== id),
          selectedId: selectedId === id ? 'focus-noise' : selectedId,
        })
      },
    }),
    {
      name: 'ff-music',
      partialize: (s) => ({
        selectedId: s.selectedId,
        volume: s.volume,
        spotify: s.spotify,
        customTracks: s.customTracks.filter((t) => t.kind === 'url'),
      }),
    }
  )
)
