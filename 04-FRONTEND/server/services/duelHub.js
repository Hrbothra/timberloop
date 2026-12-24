import { randomUUID } from 'node:crypto'

const DUEL_TTL_MS = 1000 * 60 * 90 // prune stale duels after 90 minutes

/**
 * In-memory live focus duel room registry + SSE subscriber broadcast.
 * Settled match results are persisted to PostgreSQL/SQLite via ranked_matches & ratings.
 */
export function createDuelHub() {
  const duels = new Map()
  const clients = new Set() // Set<{ userId: string, res: ServerResponse }>

  function prune() {
    const cutoff = Date.now() - DUEL_TTL_MS
    for (const [id, d] of duels.entries()) {
      const updated = new Date(d.updatedAt).getTime()
      if (Number.isFinite(updated) && updated < cutoff) {
        duels.delete(id)
      }
    }
  }

  function snapshot() {
    prune()
    return Array.from(duels.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  }

  function broadcast(event, data) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
    for (const client of clients) {
      try {
        client.res.write(payload)
      } catch {
        clients.delete(client)
      }
    }
  }

  function subscribe(userId, res) {
    const entry = { userId, res }
    clients.add(entry)
    return () => {
      clients.delete(entry)
    }
  }

  function createChallenge({ userId, username, rating, durationMinutes }) {
    prune()
    // Cancel any previous open duel created by this user so each player hosts at most 1 open duel.
    for (const d of duels.values()) {
      if (d.hostId === userId && d.status === 'open') {
        d.status = 'cancelled'
        d.updatedAt = new Date().toISOString()
      }
    }
    const now = new Date().toISOString()
    const mins = Math.max(5, Math.min(60, Math.round(Number(durationMinutes) || 25)))
    const duel = {
      id: randomUUID(),
      hostId: userId,
      hostName: username,
      hostRating: Number(rating) || 1000,
      guestId: null,
      guestName: null,
      guestRating: null,
      durationMinutes: mins,
      status: 'open', // 'open' | 'active' | 'settled' | 'cancelled'
      winnerId: null,
      hostCompleted: false,
      guestCompleted: false,
      startedAt: null,
      endsAt: null,
      createdAt: now,
      updatedAt: now,
    }
    duels.set(duel.id, duel)
    broadcast('duels', { duels: snapshot() })
    return duel
  }

  function joinChallenge({ duelId, userId, username, rating }) {
    const duel = duels.get(duelId)
    if (!duel) return { error: 'not_found', message: 'Duel room not found.' }
    if (duel.status !== 'open') return { error: 'not_open', message: 'This duel is no longer open.' }
    if (duel.hostId === userId) return { error: 'self_join', message: 'You cannot join your own duel.' }

    const startMs = Date.now()
    const endsAt = new Date(startMs + duel.durationMinutes * 60_000).toISOString()
    duel.guestId = userId
    duel.guestName = username
    duel.guestRating = Number(rating) || 1000
    duel.status = 'active'
    duel.startedAt = new Date(startMs).toISOString()
    duel.endsAt = endsAt
    duel.updatedAt = duel.startedAt
    broadcast('duels', { duels: snapshot(), startedDuelId: duel.id })
    return { duel }
  }

  function cancelChallenge({ duelId, userId }) {
    const duel = duels.get(duelId)
    if (!duel) return { error: 'not_found', message: 'Duel room not found.' }
    if (duel.hostId !== userId) return { error: 'forbidden', message: 'Only the host can cancel an open duel.' }
    if (duel.status !== 'open') return { error: 'cannot_cancel', message: 'Active or finished duels cannot be cancelled.' }
    duel.status = 'cancelled'
    duel.updatedAt = new Date().toISOString()
    broadcast('duels', { duels: snapshot() })
    return { duel }
  }

  function finishParticipant({ duelId, userId, abandoned = false }) {
    const duel = duels.get(duelId)
    if (!duel) return { error: 'not_found', message: 'Duel room not found.' }
    if (duel.hostId !== userId && duel.guestId !== userId) {
      return { error: 'forbidden', message: 'You are not a participant in this duel.' }
    }
    if (duel.status === 'settled') return { duel, alreadySettled: true }
    if (duel.status !== 'active') return { error: 'not_active', message: 'Duel is not active.' }

    const isHost = duel.hostId === userId
    const opponentId = isHost ? duel.guestId : duel.hostId

    if (abandoned) {
      duel.status = 'settled'
      duel.winnerId = opponentId
      duel.updatedAt = new Date().toISOString()
      broadcast('duels', { duels: snapshot(), settledDuelId: duel.id })
      return { duel, outcomeForCaller: 'loss', opponentId }
    }

    if (isHost) duel.hostCompleted = true
    else duel.guestCompleted = true

    duel.status = 'settled'
    duel.winnerId = userId
    duel.updatedAt = new Date().toISOString()
    broadcast('duels', { duels: snapshot(), settledDuelId: duel.id })
    return { duel, outcomeForCaller: 'win', opponentId }
  }

  function get(duelId) {
    prune()
    return duels.get(duelId) || null
  }

  return {
    get,
    list: snapshot,
    subscribe,
    broadcast,
    createChallenge,
    joinChallenge,
    cancelChallenge,
    finishParticipant,
  }
}
