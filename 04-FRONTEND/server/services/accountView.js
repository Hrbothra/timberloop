/**
 * accountView.js — public user/account shapes and balance helpers shared by
 * the route modules. Never returns password hashes or internal columns.
 */
import { queryOne } from '../databaseService.js'

export function publicUser(user) {
  return user
    ? { id: user.id, email: user.email, username: user.username, role: user.role || 'user', createdAt: user.created_at }
    : null
}

export function publicAccount(account) {
  return account
    ? {
        id: account.id,
        userId: account.user_id,
        email: account.email,
        username: account.username,
        xp: account.xp,
        cosmeticCurrency: account.cosmetic_currency,
        wither: account.wither,
        equippedCosmetic: account.equipped_cosmetic || null,
        createdAt: account.created_at,
      }
    : null
}

/** Account record for a user (balances live on accounts). */
export async function getAccount(userId) {
  return await queryOne('SELECT * FROM accounts WHERE user_id = $1', [userId])
}

export async function balancesOf(userId) {
  const a = await getAccount(userId)
  return { xp: a ? a.xp : 0, cosmeticCurrency: a ? a.cosmetic_currency : 0, wither: a ? a.wither : 0 }
}
