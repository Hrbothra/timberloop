/**
 * rankedService.js — ELO rating math and verified-match settlement.
 *
 * Self-reported match results (POST /api/ranked/match) stay practice-only.
 * Only server-verified duel results reach settleVerifiedDuel(), which pays
 * XP and changes rating inside one transaction.
 */
import { randomUUID } from 'node:crypto'
import { execute, queryOne, withTransaction } from '../databaseService.js'
import { log } from '../security.js'

export const RANKED_RULES = Object.freeze({
  COOLDOWN_S: 30,
  DAILY_CAP: 20,
  K_FACTOR: 24,
  XP_WIN: 15,
  XP_DRAW: 10,
  XP_LOSS: 5,
})

export async function getRating(userId) {
  const row = await queryOne('SELECT rating FROM ratings WHERE user_id = $1', [userId])
  return row ? Number(row.rating) : 1000
}

export async function ensureRating(userId) {
  await execute('INSERT INTO ratings (user_id, rating) VALUES ($1, 1000) ON CONFLICT (user_id) DO NOTHING', [userId])
}

/** Expected score for player A against player B (both ratings). */
export function expectedScore(a, b) {
  return 1 / (1 + 10 ** ((b - a) / 400))
}

/** New rating for a player after a score in [0, 1]. */
export function nextRating(current, score, expected, kFactor = RANKED_RULES.K_FACTOR) {
  return Math.round(current + kFactor * (score - expected))
}

function rowsOf(result) {
  return Array.isArray(result?.rows) ? result.rows : []
}

/**
 * Settle a server-verified duel win/loss for both players.
 * Idempotent: a duel settles once (deterministic match row ids per duel+user).
 */
export async function settleVerifiedDuel({ duelId, winnerId, loserId, now = new Date().toISOString() }) {
  const winnerMatchId = `duel:${duelId}:${winnerId}`
  const loserMatchId = `duel:${duelId}:${loserId}`

  try {
    return await withTransaction(async (client) => {
      const existing = rowsOf(
        await client.query('SELECT id FROM ranked_matches WHERE id = $1 OR id = $2', [winnerMatchId, loserMatchId]),
      )
      if (existing.length > 0) return { alreadySettled: true }

      for (const id of [winnerId, loserId]) {
        await client.query('INSERT INTO ratings (user_id, rating) VALUES ($1, 1000) ON CONFLICT (user_id) DO NOTHING', [id])
      }
      const winnerRow = rowsOf(await client.query('SELECT rating FROM ratings WHERE user_id = $1', [winnerId]))[0]
      const loserRow = rowsOf(await client.query('SELECT rating FROM ratings WHERE user_id = $1', [loserId]))[0]
      const winnerOld = Number(winnerRow?.rating ?? 1000)
      const loserOld = Number(loserRow?.rating ?? 1000)

      const winnerExpected = expectedScore(winnerOld, loserOld)
      const loserExpected = expectedScore(loserOld, winnerOld)
      const winnerNew = nextRating(winnerOld, 1, winnerExpected)
      const loserNew = nextRating(loserOld, 0, loserExpected)

      await client.query(
        'UPDATE ratings SET rating = $1, wins = wins + 1, updated_at = $2 WHERE user_id = $3',
        [winnerNew, now, winnerId],
      )
      await client.query(
        'UPDATE ratings SET rating = $1, losses = losses + 1, updated_at = $2 WHERE user_id = $3',
        [loserNew, now, loserId],
      )

      const awards = {}
      for (const [playerId, opponentId, outcome, requestedXp] of [
        [winnerId, loserId, 'win', RANKED_RULES.XP_WIN],
        [loserId, winnerId, 'loss', RANKED_RULES.XP_LOSS],
      ]) {
        const accountRow = rowsOf(
          await client.query('SELECT daily_xp FROM accounts WHERE user_id = $1', [playerId]),
        )[0]
        if (!accountRow) throw new Error('Account not found for ranked settlement')
        const dailyXp = Number(accountRow.daily_xp) || 0
        const allowed = Math.max(0, Math.min(requestedXp, 300 - dailyXp))
        if (allowed !== requestedXp) {
          await client.query(
            'INSERT INTO integrity_events (id, user_id, session_id, event_type, detail, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
            [randomUUID(), playerId, null, 'ranked_daily_xp_cap_hit', JSON.stringify({ requested: requestedXp, allowed }), now],
          )
        }
        if (allowed > 0) {
          await client.query(
            'UPDATE accounts SET xp = xp + $1, daily_xp = daily_xp + $1, updated_at = $2 WHERE user_id = $3',
            [allowed, now, playerId],
          )
        }
        await client.query(
          'INSERT INTO ranked_matches (id, user_id, opponent_id, outcome, xp_delta, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [outcome === 'win' ? winnerMatchId : loserMatchId, playerId, opponentId, outcome, allowed, now],
        )
        awards[playerId] = { outcome, xpDelta: allowed }
      }

      return {
        alreadySettled: false,
        winner: { userId: winnerId, ratingOld: winnerOld, ratingNew: winnerNew, xpDelta: awards[winnerId].xpDelta },
        loser: { userId: loserId, ratingOld: loserOld, ratingNew: loserNew, xpDelta: awards[loserId].xpDelta },
      }
    })
  } catch (err) {
    log('error', 'ranked.settle_failed', { duelId, message: err?.message })
    throw err
  }
}
