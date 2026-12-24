/**
 * Forest routes — read the user's forest and plant one tree per focus session.
 * Mounted at /api/forest.
 */
import { Router } from 'express'
import { randomInt, randomUUID } from 'node:crypto'
import { queryOne, queryMany, execute } from '../databaseService.js'
import { schemas, validateBody } from '../services/validation.js'
import { invalidPayload } from '../services/http.js'
import { getAccount } from '../services/accountView.js'
import { SPECIES } from '../../app/src/State/species.js'

const SPECIES_BY_ID = new Map(SPECIES.map((s) => [s.id, s]))

function publicTree(row) {
  return row
    ? {
        id: row.id,
        sessionId: row.session_id,
        speciesId: row.species_id,
        stage: row.stage,
        position: [row.position_x, row.position_y, row.position_z],
        rotationY: row.rotation_y,
        scale: row.scale,
        seed: row.seed,
        alive: !!row.alive,
        focusMinutes: row.focus_minutes,
        plantedAt: row.planted_at,
      }
    : null
}

export function forestRoutes(requireAuth) {
  const router = Router()

  router.get('/trees', requireAuth, async (req, res) => {
    const rows = await queryMany('SELECT * FROM trees WHERE user_id = $1 ORDER BY planted_at ASC', [req.user.id])
    const account = await getAccount(req.user.id)
    res.json({ trees: rows.map(publicTree), wither: account ? account.wither : 0 })
  })

  router.post('/tree', requireAuth, async (req, res) => {
    const parsed = validateBody(schemas.forestTree, req.body)
    if (!parsed.ok) return invalidPayload(res, parsed.errors)
    const { speciesId, outcome, focusMinutes, sessionId } = parsed.value
    const species = SPECIES_BY_ID.get(speciesId)
    if (!species) {
      return res.status(400).json({ error: 'unknown_species', message: 'Unknown tree species.' })
    }

    // Ownership check: starter species are free; every other species needs a
    // purchase row for this user. Client-supplied species cannot bypass the shop.
    if (species.unlockCost > 0) {
      const owned = await queryOne(
        'SELECT 1 AS ok FROM shop_purchases WHERE user_id = $1 AND item_id = $2',
        [req.user.id, species.id],
      )
      if (!owned) {
        return res.status(403).json({ error: 'species_not_owned', message: 'Unlock this species in the shop first.' })
      }
    }

    // The linked focus session is authoritative for the tree outcome. A client
    // cannot upgrade a tree stage by sending a different outcome value.
    const sessionRow = sessionId
      ? await queryOne('SELECT id, outcome FROM focus_sessions WHERE id = $1 AND user_id = $2', [sessionId, req.user.id])
      : null
    const resolvedOutcome = ['completed', 'partial', 'failed'].includes(sessionRow?.outcome)
      ? sessionRow.outcome
      : outcome

    // Life-stage by outcome, mirroring domain.js stageForOutcome.
    const startStage = resolvedOutcome === 'completed' ? 'small' : resolvedOutcome === 'partial' ? 'bush' : 'sapling'
    const alive = resolvedOutcome !== 'failed'

    // Stable pseudo-random placement on the plot (6x6 inner area).
    const countRow = await queryOne('SELECT COUNT(*) AS c FROM trees WHERE user_id = $1', [req.user.id])
    const count = countRow ? Number(countRow.c) : 0
    const x = (count % 6) - 2.5 + Math.random() * 0.2 - 0.1
    const z = Math.floor(count / 6) % 6 - 2.5 + Math.random() * 0.2 - 0.1
    const seed = randomInt(1, 1_000_001)
    const rotationY = Math.random() * Math.PI * 2 - Math.PI
    const scale = 0.9 + Math.random() * 0.18
    const now = new Date().toISOString()
    const treeId = randomUUID()
    // sessionId may be an unknown/synthetic id — guard the FK by defaulting to null.
    const safeSessionId = sessionRow ? sessionId : null

    // One tree per session: a retry returns the existing tree instead of
    // planting a second one for the same completed session.
    if (safeSessionId) {
      const existingTreeRow = await queryOne(
        'SELECT id FROM trees WHERE session_id = $1 AND user_id = $2',
        [safeSessionId, req.user.id],
      )
      if (existingTreeRow) {
        const existingTree = publicTree(await queryOne('SELECT * FROM trees WHERE id = $1', [existingTreeRow.id]))
        return res.status(200).json({ tree: existingTree, alreadyPlanted: true })
      }
    }

    // Trees sit on the ground plane: position_y is the literal 0, position_x/z
    // carry the x/z plot coordinates.
    await execute(`
      INSERT INTO trees (id, session_id, user_id, species_id, stage, position_x, position_y, position_z,
        rotation_y, scale, seed, alive, focus_minutes, planted_at, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9, $10, $11, $12, $13, $14, $15)
    `, [treeId, safeSessionId, req.user.id, species.id, startStage, x, z, rotationY, scale, seed, alive ? true : false, focusMinutes, now, now, now])

    const tree = publicTree(await queryOne('SELECT * FROM trees WHERE id = $1', [treeId]))
    res.status(201).json({ tree })
  })

  return router
}
