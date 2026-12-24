/**
 * Shop routes — species catalog (XP), species purchase, and cosmetic titles
 * (cosmetic currency). Mounted at /api/shop.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { queryOne, queryMany, withTransaction } from '../databaseService.js'
import { schemas, validateBody } from '../services/validation.js'
import { invalidPayload } from '../services/http.js'
import { balancesOf, getAccount } from '../services/accountView.js'
import { writeAudit } from '../services/auditLog.js'
import { SPECIES } from '../../app/src/State/species.js'
import { COSMETIC_ITEMS, getCosmetic } from '../../app/src/State/cosmetics.js'

const SHOP_CATALOG = SPECIES.map((s) => ({
  id: s.id,
  name: s.name,
  speciesId: s.id,
  cost: s.unlockCost,
  currency: 'xp',
  rarity: s.rarity,
  description: s.blurb,
  alreadyOwned: s.unlockCost === 0,
}))

export function shopRoutes(requireAuth, rateLimit) {
  const router = Router()

  router.get('/inventory', requireAuth, async (req, res) => {
    const account = await getAccount(req.user.id)
    const ownedRows = await queryMany('SELECT item_id FROM shop_purchases WHERE user_id = $1', [req.user.id])
    const owned = new Set(ownedRows.map((r) => r.item_id))
    const cosmeticRows = await queryMany('SELECT item_id FROM cosmetic_purchases WHERE user_id = $1', [req.user.id])
    const ownedCosmetics = cosmeticRows.map((r) => r.item_id)

    const inventory = SHOP_CATALOG.map((item) => ({
      ...item,
      // Starter species (cost 0) is always owned.
      unlocked: item.cost === 0 ? true : owned.has(item.id),
    }))

    res.json({
      inventory,
      ownedSpecies: [...new Set([...owned])].filter((id) => id !== undefined),
      cosmetics: {
        catalog: COSMETIC_ITEMS,
        owned: ownedCosmetics,
        equipped: account?.equipped_cosmetic || null,
      },
      balances: account
        ? { xp: account.xp, cosmeticCurrency: account.cosmetic_currency, wither: account.wither }
        : { xp: 0, cosmeticCurrency: 0, wither: 0 },
    })
  })

  router.post('/buy', requireAuth, rateLimit('shop'), async (req, res) => {
    const parsed = validateBody(schemas.shopBuy, req.body)
    if (!parsed.ok) return invalidPayload(res, parsed.errors)
    const itemId = parsed.value.itemId
    const item = SHOP_CATALOG.find((i) => i.id === itemId)
    if (!item) return res.status(404).json({ error: 'unknown_item', message: 'Unknown species.' })

    if (item.cost === 0) {
      return res.status(409).json({ error: 'already_owned', message: 'That species is the free starter.' })
    }

    const owned = await queryOne('SELECT * FROM shop_purchases WHERE user_id = $1 AND item_id = $2', [req.user.id, itemId])
    if (owned) {
      // Idempotent "you already own this": return the existing purchase with
      // current balances instead of a hard error, so retries are safe.
      return res.json({
        purchase: owned, alreadyOwned: true, balances: await balancesOf(req.user.id) })
    }

    const account = await getAccount(req.user.id)
    if (!account || account.xp < item.cost) {
      return res.status(400).json({ error: 'insufficient_funds', message: 'Not enough XP to unlock this species.' })
    }

    const clientKey = parsed.value.idempotencyKey == null ? itemId : parsed.value.idempotencyKey
    const idempotencyKey = `${req.user.id}:${clientKey.trim()}`
    const existing = await queryOne('SELECT id FROM shop_purchases WHERE idempotency_key = $1', [idempotencyKey])
    if (existing) {
      const p = await queryOne('SELECT * FROM shop_purchases WHERE id = $1', [existing.id])
      return res.json({
        purchase: p, balances: await balancesOf(req.user.id) })
    }

    const now = new Date().toISOString()
    let purchaseId
    try {
      await withTransaction(async (client) => {
        await client.query('UPDATE accounts SET xp = xp - $1, updated_at = $2 WHERE user_id = $3',
          [item.cost, now, req.user.id])
        purchaseId = randomUUID()
        await client.query(`
          INSERT INTO shop_purchases (id, user_id, item_id, item_name, cost, currency, idempotency_key, created_at)
          VALUES ($1, $2, $3, $4, $5, 'xp', $6, $7)
        `, [purchaseId, req.user.id, itemId, item.name, item.cost, idempotencyKey, now])
      })
    } catch (err) {
      console.error('[shop/buy] failed:', err)
      return res.status(500).json({ error: 'server_error', message: 'Purchase failed.' })
    }

    const purchase = await queryOne('SELECT * FROM shop_purchases WHERE id = $1', [purchaseId])
    res.json({
      purchase, balances: await balancesOf(req.user.id) })
  })

  // ── Cosmetics (spend cosmetic_currency, display-only titles) ──────────────
  router.post('/cosmetics/buy', requireAuth, rateLimit('shop'), async (req, res) => {
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : ''
    const item = getCosmetic(itemId)
    if (!item) return res.status(404).json({ error: 'unknown_item', message: 'Unknown cosmetic item.' })

    const owned = await queryOne('SELECT * FROM cosmetic_purchases WHERE user_id = $1 AND item_id = $2', [req.user.id, itemId])
    if (owned) {
      return res.json({ purchase: owned, alreadyOwned: true, balances: await balancesOf(req.user.id) })
    }

    const account = await getAccount(req.user.id)
    if (!account || account.cosmetic_currency < item.cost) {
      return res.status(400).json({ error: 'insufficient_funds', message: 'Not enough cosmetic points for this title.' })
    }

    const now = new Date().toISOString()
    const purchaseId = randomUUID()
    try {
      await withTransaction(async (client) => {
        const updated = await client.query(
          'UPDATE accounts SET cosmetic_currency = cosmetic_currency - $1, updated_at = $2 WHERE user_id = $3 AND cosmetic_currency >= $1',
          [item.cost, now, req.user.id],
        )
        if (updated.rowCount !== 1) throw new Error('insufficient_funds')
        await client.query(
          'INSERT INTO cosmetic_purchases (id, user_id, item_id, item_name, cost, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [purchaseId, req.user.id, item.id, item.name, item.cost, now],
        )
      })
    } catch (err) {
      if (err?.message === 'insufficient_funds') {
        return res.status(400).json({ error: 'insufficient_funds', message: 'Not enough cosmetic points for this title.' })
      }
      console.error('[shop/cosmetics/buy] failed:', err)
      return res.status(500).json({ error: 'server_error', message: 'Purchase failed.' })
    }

    writeAudit(req.user.id, 'shop.cosmetic_buy', req, { itemId: item.id, cost: item.cost })
    const purchase = await queryOne('SELECT * FROM cosmetic_purchases WHERE id = $1', [purchaseId])
    res.status(201).json({ purchase, balances: await balancesOf(req.user.id) })
  })

  router.post('/cosmetics/equip', requireAuth, rateLimit('shop'), async (req, res) => {
    const raw = req.body?.itemId
    const itemId = raw === null || raw === undefined || raw === '' ? null : String(raw).trim()
    if (itemId) {
      const item = getCosmetic(itemId)
      if (!item) return res.status(404).json({ error: 'unknown_item', message: 'Unknown cosmetic item.' })
      const owned = await queryOne('SELECT id FROM cosmetic_purchases WHERE user_id = $1 AND item_id = $2', [req.user.id, itemId])
      if (!owned) return res.status(403).json({ error: 'item_not_owned', message: 'Buy this title before equipping it.' })
    }
    const now = new Date().toISOString()
    await withTransaction(async (client) => {
      await client.query('UPDATE accounts SET equipped_cosmetic = $1, updated_at = $2 WHERE user_id = $3', [itemId, now, req.user.id])
    })
    writeAudit(req.user.id, 'shop.cosmetic_equip', req, { itemId })
    res.json({ equipped: itemId, balances: await balancesOf(req.user.id) })
  })

  // Species catalog (server-authoritative).
  router.get('/catalog', requireAuth, rateLimit('general'), (_req, res) => {
    const versioned = {
      version: 1,
      species: SPECIES.map((s) => ({
        id: s.id, name: s.name, rarity: s.rarity, unlockCost: s.unlockCost, blurb: s.blurb,
      })),
    }
    res.json(versioned)
  })

  return router
}
