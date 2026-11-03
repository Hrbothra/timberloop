/**
 * Load the project-root .env before any other module evaluates.
 *
 * ES module imports are hoisted and evaluated in source order, so importing
 * this module first guarantees `DATABASE_URL`, `PORT`, etc. are present before
 * `06-DATABASE/Seed-Data/db.js` (which throws when DATABASE_URL is missing)
 * is evaluated.
 */
import { fileURLToPath } from "node:url";

try {
  process.loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url)));
} catch {
  // No .env file present — rely on the ambient environment.
}
