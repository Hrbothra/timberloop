/**
 * Seed the PostgreSQL `species_catalog` from the SPA's canonical species list.
 * Idempotent: re-running updates prices/rarity in place.
 *
 *   node 06-DATABASE/Seed-Data/seedSpecies.js    (with DATABASE_URL set)
 */
import { pool, query } from "./db.js";
import { SPECIES } from "../../04-FRONTEND/State/species.js";

async function main() {
  const rows = SPECIES.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.blurb ?? "",
    cost: Number(s.unlockCost ?? 0),
    currency: "xp",
    rarity: s.rarity ?? "common",
    isActive: true
  }));

  for (const r of rows) {
    await query(
      `INSERT INTO species_catalog (id, name, description, cost, currency, rarity, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         cost = EXCLUDED.cost,
         currency = EXCLUDED.currency,
         rarity = EXCLUDED.rarity,
         is_active = TRUE`,
      [r.id, r.name, r.description, r.cost, r.currency, r.rarity]
    );
  }

  const { rows: countRows } = await query(
    `SELECT COUNT(*)::int AS n FROM species_catalog WHERE is_active = TRUE`
  );
  console.log(`[seed] upserted ${rows.length} species; catalog now has ${countRows[0].n} active.`);
  await pool.end();
}

main().catch((error) => {
  console.error("[seed] failed:", error.message);
  process.exit(1);
});
