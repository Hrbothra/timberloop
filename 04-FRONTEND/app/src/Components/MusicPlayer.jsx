/**
 * MusicPlayer — in-session focus audio.
 *
 * Default sound is generated brown noise (no external playlist, no bundled
 * songs). Users can attach their own audio by direct URL, or pick a local file
 * for the current tab. Everything is controlled by explicit play/pause.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BUILTIN_TRACKS, useMusicStore } from '../State/musicStore.js'

const formatName = (name) => name.replace(/[_-]+/g, ' ').replace(/\.(mp3|m4a|ogg|wav|webm)$/i, '')

export default function MusicPlayer({ className = '', showSpotify = true }) {
  const selectedId = useMusicStore((s) => s.selectedId)
  const volume = useMusicStore((s) => s.volume)
  const customTracks = useMusicStore((s) => s.customTracks)
  const spotify = useMusicStore((s) => s.spotify)
  const setSpotify = useMusicStore((s) => s.setSpotify)
  const clearSpotify = useMusicStore((s) => s.clearSpotify)
  const selectTrack = useMusicStore((s) => s.selectTrack)
  const setVolume = useMusicStore((s) => s.setVolume)
  const addTrack = useMusicStore((s) => s.addTrack)
  const removeTrack = useMusicStore((s) => s.removeTrack)

  const [fileTracks, setFileTracks] = useState([])
  const [playing, setPlaying] = useState(false)
  const [attachUrl, setAttachUrl] = useState('')
  const [attachName, setAttachName] = useState('')
  const [attachError, setAttachError] = useState('')
  const [spotifyInput, setSpotifyInput] = useState('')
  const [spotifyError, setSpotifyError] = useState('')

  const audioRef = useRef(null)
  const ctxRef = useRef(null)
  const gainRef = useRef(null)
  const noiseNodesRef = useRef([])
  const lastPreviewAtRef = useRef(0)

  // Brief soft tone when dragging volume while paused/stopped so users feel the exact loudness level.
  const previewVolumeLevel = useCallback((nextVolume) => {
    if (playing) return
    const nowMs = Date.now()
    if (nowMs - lastPreviewAtRef.current < 160) return
    lastPreviewAtRef.current = nowMs
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    try {
      if (!ctxRef.current) ctxRef.current = new AudioCtx()
      const ctx = ctxRef.current
      if (ctx.state === 'suspended') ctx.resume()
      const t = ctx.currentTime
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(392, t)
      const peak = Math.max(0.001, Math.min(0.28, Number(nextVolume) * 0.24))
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(peak, t + 0.018)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      osc.connect(g).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.15)
    } catch {
      /* ignore autoplay restrictions */
    }
  }, [playing])

  const tracks = useMemo(() => [...BUILTIN_TRACKS, ...customTracks, ...fileTracks], [customTracks, fileTracks])
  const selected = tracks.find((t) => t.id === selectedId) || BUILTIN_TRACKS[0]

  const stopNoise = useCallback(() => {
    for (const node of noiseNodesRef.current) {
      try {
        node.stop?.()
      } catch {
        /* already stopped */
      }
      try {
        node.disconnect?.()
      } catch {
        /* already disconnected */
      }
    }
    noiseNodesRef.current = []
  }, [])

  const stopAll = useCallback(() => {
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    stopNoise()
    setPlaying(false)
  }, [stopNoise])

  const startNoise = useCallback(
    (track) => {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) {
        setAttachError('Your browser does not support generated audio.')
        return false
      }
      if (!ctxRef.current) ctxRef.current = new AudioCtx()
      const ctx = ctxRef.current
      if (ctx.state === 'suspended') ctx.resume()

      const gain = ctx.createGain()
      gain.gain.value = volume
      gain.connect(ctx.destination)
      gainRef.current = gain

      const preset = track?.preset || 'brown'

      if (preset === 'binaural-alpha' || preset === 'binaural-theta') {
        const baseFreq = preset === 'binaural-alpha' ? 200 : 180
        const beatFreq = preset === 'binaural-alpha' ? 10 : 6
        const nodes = []
        if (typeof ctx.createStereoPanner === 'function') {
          const leftOsc = ctx.createOscillator()
          const leftGain = ctx.createGain()
          const leftPan = ctx.createStereoPanner()
          leftOsc.type = 'sine'
          leftOsc.frequency.value = baseFreq
          leftGain.gain.value = 0.22
          leftPan.pan.value = -1
          leftOsc.connect(leftGain).connect(leftPan).connect(gain)
          leftOsc.start()

          const rightOsc = ctx.createOscillator()
          const rightGain = ctx.createGain()
          const rightPan = ctx.createStereoPanner()
          rightOsc.type = 'sine'
          rightOsc.frequency.value = baseFreq + beatFreq
          rightGain.gain.value = 0.22
          rightPan.pan.value = 1
          rightOsc.connect(rightGain).connect(rightPan).connect(gain)
          rightOsc.start()
          nodes.push(leftOsc, leftGain, leftPan, rightOsc, rightGain, rightPan)
        } else {
          const osc = ctx.createOscillator()
          const oscGain = ctx.createGain()
          osc.type = 'sine'
          osc.frequency.value = baseFreq
          oscGain.gain.value = 0.2
          osc.connect(oscGain).connect(gain)
          osc.start()
          nodes.push(osc, oscGain)
        }
        noiseNodesRef.current = nodes
        return true
      }

      if (preset === 'drone') {
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 340
        filter.connect(gain)

        const nodes = [filter]
        const freqs = [110, 164.81, 220]
        const levels = [0.22, 0.14, 0.1]
        freqs.forEach((hz, idx) => {
          const osc = ctx.createOscillator()
          const oscGain = ctx.createGain()
          osc.type = 'sine'
          osc.frequency.value = hz
          oscGain.gain.value = levels[idx]
          osc.connect(oscGain).connect(filter)
          osc.start()
          nodes.push(osc, oscGain)
        })
        noiseNodesRef.current = nodes
        return true
      }

      const seconds = 4
      const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
      const data = buffer.getChannelData(0)

      if (preset === 'wind') {
        let b0 = 0
        let b1 = 0
        for (let i = 0; i < data.length; i += 1) {
          const white = Math.random() * 2 - 1
          b0 = 0.992 * b0 + white * 0.08
          b1 = 0.96 * b1 + white * 0.14
          data[i] = (b0 + b1) * 0.35
        }
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.value = 420
        filter.Q.value = 1.2
        const lfo = ctx.createOscillator()
        const lfoGain = ctx.createGain()
        lfo.frequency.value = 0.12
        lfoGain.gain.value = 180
        lfo.connect(lfoGain).connect(filter.frequency)
        lfo.start()
        source.connect(filter).connect(gain)
        source.start()
        noiseNodesRef.current = [source, filter, lfo, lfoGain]
        return true
      }

      if (preset === 'fireplace') {
        let last = 0
        for (let i = 0; i < data.length; i += 1) {
          const white = Math.random() * 2 - 1
          last = (last + 0.025 * white) / 1.025
          const crackle = Math.random() > 0.9992 ? (Math.random() * 0.9 + 0.3) * (Math.random() > 0.5 ? 1 : -1) : 0
          data[i] = last * 2.2 + crackle * 0.55
        }
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 1400
        source.connect(filter).connect(gain)
        source.start()
        noiseNodesRef.current = [source, filter]
        return true
      }

      if (preset === 'white') {
        for (let i = 0; i < data.length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * 0.18
        }
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 3200
        source.connect(filter).connect(gain)
        source.start()
        noiseNodesRef.current = [source, filter]
        return true
      }

      if (preset === 'rain') {
        let b0 = 0
        let b1 = 0
        let b2 = 0
        for (let i = 0; i < data.length; i += 1) {
          const white = Math.random() * 2 - 1
          b0 = 0.99765 * b0 + white * 0.099046
          b1 = 0.963 * b1 + white * 0.2965164
          b2 = 0.57 * b2 + white * 1.0526913
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16
        }
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.value = 950
        filter.Q.value = 0.55
        source.connect(filter).connect(gain)
        source.start()
        noiseNodesRef.current = [source, filter]
        return true
      }

      let last = 0
      for (let i = 0; i < data.length; i += 1) {
        const white = Math.random() * 2 - 1
        last = (last + 0.02 * white) / 1.02
        data[i] = last * 3.2
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(gain)
      source.start()
      noiseNodesRef.current = [source]
      return true
    },
    [volume]
  )

  const playTrack = useCallback(
    async (track = selected) => {
      setAttachError('')
      const audio = audioRef.current
      if (!track || track.kind === 'silence') {
        stopAll()
        return
      }
      if (track.kind === 'noise') {
        audio?.pause()
        stopNoise()
        if (startNoise(track)) setPlaying(true)
        return
      }
      stopNoise()
      if (!audio) return
      if (audio.src !== track.url) audio.src = track.url
      audio.volume = volume
      try {
        await audio.play()
        setPlaying(true)
      } catch {
        setPlaying(false)
        setAttachError('This audio could not play. Check that the link points directly to an audio file.')
      }
    },
    [selected, startNoise, stopAll, stopNoise, volume]
  )

  const toggle = () => {
    if (playing) {
      if (selected.kind === 'noise') {
        stopNoise()
      } else {
        audioRef.current?.pause()
      }
      setPlaying(false)
      return
    }
    playTrack(selected)
  }

  const chooseTrack = (track) => {
    selectTrack(track.id)
    if (playing) playTrack(track)
  }

  // Keep generated/attached audio in sync with the volume slider.
  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = volume
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  // Explicit teardown: audio must never keep playing after leaving the page.
  useEffect(() => {
    return () => {
      for (const node of noiseNodesRef.current) {
        try {
          node.stop?.()
        } catch {
          /* already stopped */
        }
      }
      noiseNodesRef.current = []
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.removeAttribute('src')
      }
      ctxRef.current?.close?.().catch(() => {})
    }
  }, [])

  const handleAttachUrl = (event) => {
    event.preventDefault()
    setAttachError('')
    const result = addTrack({ name: attachName, url: attachUrl })
    if (!result.ok) {
      setAttachError(result.error)
      return
    }
    setAttachUrl('')
    setAttachName('')
    if (playing) playTrack(result.track)
  }

  const handleSpotify = (event) => {
    event.preventDefault()
    const result = setSpotify(spotifyInput)
    if (!result.ok) {
      setSpotifyError(result.error)
      return
    }
    setSpotifyError('')
    setSpotifyInput('')
  }

  const handleFile = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('audio/')) {
      setAttachError('Choose an audio file (mp3, m4a, ogg, wav).')
      return
    }
    const track = {
      id: `file-${Date.now()}`,
      name: formatName(file.name),
      url: URL.createObjectURL(file),
      kind: 'file',
    }
    setFileTracks((prev) => [...prev, track])
    selectTrack(track.id)
    setAttachError('')
    if (playing) playTrack(track)
    event.target.value = ''
  }

  return (
    <section
      aria-label="Focus sound"
      className={`rounded-xl2 border border-line bg-surface p-4 shadow-card ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">Focus sound</h2>
          <p className="mt-0.5 text-xs text-muted">Defaults to generated focus noise. Attach anything you like.</p>
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? 'Pause focus sound' : 'Play focus sound'}
          className="btn btn--secondary btn--sm inline-flex items-center gap-2"
        >
          {playing ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          )}
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>

      <ul className="mt-3 space-y-1.5" role="list">
        {tracks.map((track) => {
          const active = track.id === selected.id
          return (
            <li key={track.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => chooseTrack(track)}
                aria-pressed={active}
                className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                  active
                    ? 'border-primary-400 bg-primary-100/40 text-ink dark:border-primary-500/50 dark:bg-primary-900/50'
                    : 'border-line bg-surface2/40 text-muted hover:border-control-border hover:text-ink'
                }`}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${active ? 'bg-primary-600 text-white' : 'bg-surface2 text-muted'}`}
                  aria-hidden="true"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 18V6l10-2v12" stroke="currentColor" strokeWidth="1.6" fill="none" />
                    <circle cx="7" cy="18" r="2.2" />
                    <circle cx="17" cy="16" r="2.2" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{track.name}</span>
                  <span className="block truncate text-[11px] text-muted">
                    {track.kind === 'noise' && track.description}
                    {track.kind === 'silence' && track.description}
                    {track.kind === 'url' && 'Attached link'}
                    {track.kind === 'file' && 'Local file · this tab only'}
                  </span>
                </span>
                {active && playing && (
                  <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Playing</span>
                )}
              </button>
              {track.kind !== 'noise' && track.kind !== 'silence' && (
                <button
                  type="button"
                  onClick={() => {
                    if (track.kind === 'file') {
                      URL.revokeObjectURL(track.url)
                      setFileTracks((prev) => prev.filter((t) => t.id !== track.id))
                      if (selected.id === track.id) selectTrack('focus-noise')
                    } else {
                      removeTrack(track.id)
                    }
                    if (selected.id === track.id) stopAll()
                  }}
                  aria-label={`Remove ${track.name}`}
                  className="btn-icon h-11 w-11 shrink-0"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <label className="mt-3 flex items-center gap-3 text-xs text-muted">
        <span className="w-12">Volume</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={(e) => {
            const val = e.target.value
            setVolume(val)
            previewVolumeLevel(val)
          }}
          className="h-1.5 flex-1 cursor-pointer accent-primary-600"
          aria-label="Focus sound volume"
        />
        <span className="w-9 text-right tabular-nums">{Math.round(volume * 100)}%</span>
      </label>

      {/* Spotify — official embed; shown only in Focus Session when enabled. */}
      {showSpotify && (
      <div className="mt-4 border-t border-line pt-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-ink">Spotify</h3>
          {spotify && (
            <button
              type="button"
              onClick={clearSpotify}
              className="text-[11px] text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              Remove
            </button>
          )}
        </div>

        {spotify ? (
          <div className="mt-2">
            {/* Compact 80px container eliminates Spotify's empty white footer box
                and keeps only track artwork, song/artist, and playback controls. */}
            <div className="overflow-hidden rounded-xl bg-[#121212] ring-1 ring-line/60" style={{ height: 80 }}>
              <iframe
                src={spotify.embedUrl}
                title="Spotify compact player"
                width="100%"
                height="80"
                frameBorder="0"
                loading="lazy"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                className="block w-full border-0"
                style={{ background: 'transparent' }}
              />
            </div>
            <p className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
              <span>Compact Spotify bar (DRM requires official playback)</span>
              <a
                href={spotify.url}
                target="_blank"
                rel="noreferrer"
                className="underline-offset-2 hover:text-ink hover:underline"
              >
                Open ↗
              </a>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSpotify} className="mt-2 space-y-2">
            <input
              type="url"
              value={spotifyInput}
              onChange={(event) => setSpotifyInput(event.target.value)}
              placeholder="Paste your Spotify playlist or track link"
              aria-label="Spotify link"
              className="w-full rounded-lg border border-control-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" className="btn btn--secondary btn--sm">
                Embed
              </button>
              <span className="text-[11px] text-muted">Uses Spotify&apos;s official player</span>
            </div>
            {spotifyError && (
              <p role="alert" className="text-[11px] text-danger">
                {spotifyError}
              </p>
            )}
            <p className="text-[11px] text-muted">
              Full tracks need a Spotify account; sign in inside the player.
            </p>
          </form>
        )}
      </div>
      )}

      <details className="mt-3 rounded-lg border border-line bg-surface2/30 px-3 py-2">
        <summary className="cursor-pointer text-xs font-medium text-ink">Attach your own audio</summary>
        <form onSubmit={handleAttachUrl} className="mt-3 space-y-2">
          <input
            type="url"
            value={attachUrl}
            onChange={(e) => setAttachUrl(e.target.value)}
            placeholder="https://example.com/focus-track.mp3"
            aria-label="Audio file URL"
            className="w-full rounded-lg border border-control-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <input
            type="text"
            value={attachName}
            onChange={(e) => setAttachName(e.target.value)}
            placeholder="Name (optional)"
            aria-label="Track name"
            className="w-full rounded-lg border border-control-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="btn btn--secondary btn--sm">
              Add link
            </button>
            <label className="btn btn--ghost btn--sm cursor-pointer">
              Choose file
              <input type="file" accept="audio/*" onChange={handleFile} className="sr-only" />
            </label>
          </div>
          <p className="text-[11px] text-muted">
            Links must point directly at an audio file. Local files play in this tab only.
          </p>
          {attachError && (
            <p role="alert" className="text-[11px] text-danger">
              {attachError}
            </p>
          )}
        </form>
      </details>

      <audio ref={audioRef} onEnded={() => setPlaying(false)} onError={() => setPlaying(false)} preload="none" />
    </section>
  )
}
