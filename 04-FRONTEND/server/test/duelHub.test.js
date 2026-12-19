import { describe, expect, it } from 'vitest'
import { createDuelHub } from '../services/duelHub.js'

describe('createDuelHub', () => {
  it('creates, joins, and settles a live focus duel room', () => {
    const hub = createDuelHub()

    const created = hub.createChallenge({
      userId: 'u1',
      username: 'Alice',
      rating: 1100,
      durationMinutes: 25,
    })
    expect(created.status).toBe('open')
    expect(created.durationMinutes).toBe(25)

    // Host cannot join their own duel
    const selfJoin = hub.joinChallenge({
      duelId: created.id,
      userId: 'u1',
      username: 'Alice',
      rating: 1100,
    })
    expect(selfJoin.error).toBe('self_join')

    // Guest joins -> active duel with endsAt set
    const joined = hub.joinChallenge({
      duelId: created.id,
      userId: 'u2',
      username: 'Bob',
      rating: 1050,
    })
    expect(joined.duel.status).toBe('active')
    expect(joined.duel.guestId).toBe('u2')
    expect(joined.duel.endsAt).toBeTruthy()

    // Participant completes -> settled with caller as winner
    const settled = hub.finishParticipant({
      duelId: created.id,
      userId: 'u2',
      abandoned: false,
    })
    expect(settled.outcomeForCaller).toBe('win')
    expect(settled.opponentId).toBe('u1')
    expect(settled.duel.status).toBe('settled')
    expect(settled.duel.winnerId).toBe('u2')
  })

  it('forfeiting awards victory to the opponent', () => {
    const hub = createDuelHub()
    const created = hub.createChallenge({
      userId: 'u1',
      username: 'Alice',
      rating: 1000,
      durationMinutes: 15,
    })
    hub.joinChallenge({ duelId: created.id, userId: 'u2', username: 'Bob', rating: 1000 })

    const forfeit = hub.finishParticipant({ duelId: created.id, userId: 'u1', abandoned: true })
    expect(forfeit.outcomeForCaller).toBe('loss')
    expect(forfeit.opponentId).toBe('u2')
    expect(forfeit.duel.winnerId).toBe('u2')
  })
})
