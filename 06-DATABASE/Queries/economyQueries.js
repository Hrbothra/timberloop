/**
 * Focus Forge — Economy & Shop Queries
 */

export const economyQueries = Object.freeze({
  async getBalance(client, userId) {
    const text = `
      SELECT user_id, xp, cosmetic_currency, wither, updated_at
      FROM user_balances
      WHERE user_id = $1
      LIMIT 1
    `;
    const res = await client.query(text, [userId]);
    if (res.rows[0]) return res.rows[0];

    // Initialize balance row if first access
    const initText = `
      INSERT INTO user_balances (user_id, xp, cosmetic_currency, wither)
      VALUES ($1, 0, 0, 0)
      ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
      RETURNING user_id, xp, cosmetic_currency, wither, updated_at
    `;
    const initRes = await client.query(initText, [userId]);
    return initRes.rows[0];
  },

  async getBalanceForUpdate(client, userId) {
    // Ensure row exists first
    await client.query(
      `
        INSERT INTO user_balances (user_id, xp, cosmetic_currency, wither)
        VALUES ($1, 0, 0, 0)
        ON CONFLICT (user_id) DO NOTHING
      `,
      [userId]
    );

    const text = `
      SELECT user_id, xp, cosmetic_currency, wither, updated_at
      FROM user_balances
      WHERE user_id = $1
      FOR UPDATE
    `;
    const res = await client.query(text, [userId]);
    return res.rows[0];
  },

  async updateBalance(client, userId, { xp, cosmeticCurrency, wither }) {
    const text = `
      UPDATE user_balances
      SET
        xp = COALESCE($2, xp),
        cosmetic_currency = COALESCE($3, cosmetic_currency),
        wither = COALESCE($4, wither),
        updated_at = NOW()
      WHERE user_id = $1
      RETURNING user_id, xp, cosmetic_currency, wither, updated_at
    `;
    const res = await client.query(text, [
      userId,
      xp ?? null,
      cosmeticCurrency ?? null,
      wither ?? null
    ]);
    return res.rows[0];
  },

  async listCatalog(client) {
    const text = `
      SELECT id, name, description, cost, currency, rarity
      FROM species_catalog
      WHERE is_active = TRUE
      ORDER BY cost ASC, name ASC
    `;
    const res = await client.query(text);
    return res.rows;
  },

  async findCatalogItem(client, itemId) {
    const text = `
      SELECT id, name, description, cost, currency, rarity
      FROM species_catalog
      WHERE id = $1 AND is_active = TRUE
      LIMIT 1
    `;
    const res = await client.query(text, [itemId]);
    return res.rows[0] ?? null;
  },

  async listUnlockedSpecies(client, userId) {
    const text = `
      SELECT species_id, unlocked_at
      FROM user_unlocked_species
      WHERE user_id = $1
    `;
    const res = await client.query(text, [userId]);
    // Always include starter oak
    const set = new Set(["oak", ...res.rows.map((r) => r.species_id)]);
    return Array.from(set);
  },

  async unlockSpecies(client, userId, speciesId) {
    const text = `
      INSERT INTO user_unlocked_species (user_id, species_id)
      VALUES ($1, $2)
      ON CONFLICT (user_id, species_id) DO NOTHING
      RETURNING *
    `;
    const res = await client.query(text, [userId, speciesId]);
    return res.rows[0] ?? null;
  },

  async findPurchaseByIdempotencyKey(client, idempotencyKey) {
    const text = `
      SELECT * FROM purchases
      WHERE idempotency_key = $1
      LIMIT 1
    `;
    const res = await client.query(text, [idempotencyKey]);
    return res.rows[0] ?? null;
  },

  async lockIdempotencyKey(client, idempotencyKey) {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [idempotencyKey]);
  },

  async recordPurchase(client, { id, userId, itemId, cost, currency, idempotencyKey }) {
    const text = `
      INSERT INTO purchases (id, user_id, item_id, cost, currency, idempotency_key)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    const res = await client.query(text, [
      id,
      userId,
      itemId,
      cost,
      currency,
      idempotencyKey ?? null
    ]);
    return res.rows[0];
  },

  async recordTransaction(
    client,
    { id, userId, currency, amount, balanceAfter, source, referenceId, idempotencyKey }
  ) {
    const text = `
      INSERT INTO currency_transactions (
        id, user_id, currency, amount, balance_after, source, reference_id, idempotency_key
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING *
    `;
    const res = await client.query(text, [
      id,
      userId,
      currency,
      amount,
      balanceAfter,
      source,
      referenceId ?? null,
      idempotencyKey ?? null
    ]);
    return res.rows[0] ?? null;
  },

  async listUserPurchases(client, userId) {
    const text = `
      SELECT p.*, s.name as item_name
      FROM purchases p
      JOIN species_catalog s ON p.item_id = s.id
      WHERE p.user_id = $1
      ORDER BY p.created_at DESC
    `;
    const res = await client.query(text, [userId]);
    return res.rows;
  }
});
