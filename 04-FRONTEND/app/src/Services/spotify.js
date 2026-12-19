/**
 * Spotify embed support.
 *
 * The app does not ship a playlist and does not call the Spotify Web API, so no
 * client secret or OAuth flow is needed. Users paste their own public Spotify
 * link and we render Spotify's official embed player. Full-length playback is
 * handled by Spotify inside the iframe (an account may be required).
 */
const SPOTIFY_TYPES = new Set(['playlist', 'album', 'track', 'episode', 'show', 'artist'])
const ID_PATTERN = /^[A-Za-z0-9]{10,}$/

function build(type, id) {
  return {
    type,
    id,
    url: `https://open.spotify.com/${type}/${id}`,
    embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
  }
}

export function parseSpotifyLink(input) {
  const raw = String(input || '').trim()
  if (!raw) return null

  // spotify:playlist:37i9dQZF1DX3rxVfibe1L0
  const uri = raw.match(/^spotify:(playlist|album|track|episode|show|artist):([A-Za-z0-9]+)$/i)
  if (uri && ID_PATTERN.test(uri[2])) return build(uri[1].toLowerCase(), uri[2])

  try {
    const url = new URL(raw)
    if (!/(^|\.)spotify\.com$/i.test(url.hostname)) return null
    // Links may include a locale prefix: /intl-de/track/<id>
    const parts = url.pathname.split('/').filter(Boolean)
    const typeIndex = parts.findIndex((part) => SPOTIFY_TYPES.has(part.toLowerCase()))
    if (typeIndex === -1) return null
    const type = parts[typeIndex].toLowerCase()
    const id = parts[typeIndex + 1]
    if (!id || !ID_PATTERN.test(id)) return null
    return build(type, id)
  } catch {
    return null
  }
}
