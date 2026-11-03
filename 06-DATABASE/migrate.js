/**
 * Focus Forge — Database Migration Runner
 *
 * Responsibilities:
 * - Execute migration files in order
 * - Track applied migrations in database
 * - Support idempotent re-runs
 * - Verify migration integrity
 */

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool, query, execute } from "./Seed-Data/db.js";

const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "Migrations");
const MIGRATION_TABLE = "schema_migrations";

/**
 * Ensure the migration tracking table exists.
 */
async function ensureMigrationTable() {
  await execute(`
    CREATE TABLE IF NOT EXISTS ${MIGRATION_TABLE} (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

/**
 * Calculate SHA-256 checksum of a migration file.
 */
async function getChecksum(filepath) {
  const content = await readFile(filepath, "utf8");
  const crypto = await import("node:crypto");
  return crypto.createHash("sha256").update(content).digest("hex");
}

/**
 * Get list of migration files sorted by filename.
 */
async function getMigrationFiles() {
  const entries = await readdir(MIGRATIONS_DIR, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => path.join(MIGRATIONS_DIR, entry.name))
    .sort((left, right) => left.localeCompare(right));
}

/**
 * Get already applied migrations from database.
 */
async function getAppliedMigrations() {
  const rows = (await query(`SELECT id, checksum FROM ${MIGRATION_TABLE} ORDER BY applied_at`)).rows;
  return new Map(rows.map((r) => [r.id, r.checksum]));
}

/**
 * Execute a single migration file.
 */
async function runMigration(filepath, filename) {
  const content = await readFile(filepath, "utf8");
  const checksum = await getChecksum(filepath);

  // Extract migration ID from filename (e.g., "001_initial_schema" from "001_initial_schema.sql")
  const migrationId = filename.replace(".sql", "");

  console.log(`[migrations] Running ${filename}...`);

  try {
    await pool.query(content);
    await execute(
      `INSERT INTO ${MIGRATION_TABLE} (id, filename, checksum) VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET checksum = $3, applied_at = NOW()`,
      [migrationId, filename, checksum]
    );
    console.log(`[migrations] ✓ ${filename} applied successfully`);
    return true;
  } catch (error) {
    console.error(`[migrations] ✗ ${filename} failed:`, error.message);
    throw error;
  }
}

/**
 * Run all pending migrations.
 */
export async function runMigrations() {
  console.log("[migrations] Starting migration runner...");

  await ensureMigrationTable();

  const files = await getMigrationFiles();
  const applied = await getAppliedMigrations();

  let pendingCount = 0;

  for (const filepath of files) {
    const filename = path.basename(filepath);
    const migrationId = filename.replace(".sql", "");
    const checksum = await getChecksum(filepath);

    if (applied.has(migrationId)) {
      const existingChecksum = applied.get(migrationId);
      if (existingChecksum !== checksum) {
        throw new Error(
          `Migration ${filename} has been modified after application. ` +
            `Expected checksum: ${existingChecksum}, got: ${checksum}. ` +
            `Manual intervention required.`
        );
      }
      console.log(`[migrations] ⊘ ${filename} already applied (checksum verified)`);
    } else {
      await runMigration(filepath, filename);
      pendingCount++;
    }
  }

  if (pendingCount === 0) {
    console.log("[migrations] No pending migrations. Database is up to date.");
  } else {
    console.log(`[migrations] Applied ${pendingCount} migration(s).`);
  }

  return { applied: pendingCount };
}

/**
 * Verify all migrations match their recorded checksums.
 */
export async function verifyMigrations() {
  console.log("[migrations] Verifying migration integrity...");

  await ensureMigrationTable();

  const files = await getMigrationFiles();
  const applied = await getAppliedMigrations();

  let verified = 0;
  let mismatched = 0;

  for (const filepath of files) {
    const filename = path.basename(filepath);
    const migrationId = filename.replace(".sql", "");
    const checksum = await getChecksum(filepath);

    if (applied.has(migrationId)) {
      const existingChecksum = applied.get(migrationId);
      if (existingChecksum === checksum) {
        verified++;
      } else {
        console.error(`[migrations] CHECKSUM MISMATCH: ${filename}`);
        mismatched++;
      }
    } else {
      console.warn(`[migrations] NOT APPLIED: ${filename}`);
    }
  }

  console.log(`[migrations] Verification complete: ${verified} verified, ${mismatched} mismatched`);
  return { verified, mismatched };
}

/**
 * Get migration status for reporting.
 */
export async function getMigrationStatus() {
  await ensureMigrationTable();

  const files = await getMigrationFiles();
  const applied = await getAppliedMigrations();

  return files.map((filepath) => {
    const filename = path.basename(filepath);
    const migrationId = filename.replace(".sql", "");
    const isApplied = applied.has(migrationId);
    return { id: migrationId, filename, applied: isApplied };
  });
}

/**
 * CLI entry point when run directly.
 */
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || "run";

  try {
    switch (command) {
      case "run": {
        await runMigrations();
        break;
      }
      case "verify": {
        await verifyMigrations();
        break;
      }
      case "status": {
        const status = await getMigrationStatus();
        console.table(status);
        break;
      }
      default: {
        console.error(`Unknown command: ${command}`);
        console.error("Usage: node migrate.js [run|verify|status]");
        process.exit(1);
      }
    }
  } catch (error) {
    console.error("[migrations] Fatal error:", error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run if executed directly
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
