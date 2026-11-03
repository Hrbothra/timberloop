import { Pool } from 'pg'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import { config } from 'dotenv'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
config({ path: path.join(__dirname, '.env') })

// PostgreSQL connection configuration
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'focusforge',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || '',
})

// Read the PostgreSQL schema file
const schemaPath = path.join(__dirname, '..', '..', '..', '06-DATABASE', 'Migrations', '001_initial_schema.postgres.sql')
console.log('[postgres-migrate] Schema path:', schemaPath)
const schema = fs.readFileSync(schemaPath, 'utf8')

export async function migratePostgres() {
  let client;
  try {
    client = await pool.connect()
    console.log('[postgres-migrate] Starting PostgreSQL migration...')

    // Execute the schema
    console.log('[postgres-migrate] Executing schema...')
    await client.query(schema)
    console.log('[postgres-migrate] Schema executed')

    // Install the vector extension (optional - continue if not available)
    console.log('[postgres-migrate] Installing vector extension...')
    let vectorAvailable = false;
    try {
      await client.query('CREATE EXTENSION IF NOT EXISTS vector')
      console.log('[postgres-migrate] Vector extension installed')
      vectorAvailable = true;
    } catch (vectorErr) {
      console.warn('[postgres-migrate] Vector extension not available, continuing without it:', vectorErr.message)
      console.log('[postgres-migrate] AI retrieval will fall back to Python retriever if needed')
    }

    // Create the knowledge_embeddings table (with conditional column type)
    console.log('[postgres-migrate] Creating knowledge_embeddings table...')
    if (vectorAvailable) {
      await client.query(`
        CREATE TABLE IF NOT EXISTS knowledge_embeddings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          content TEXT NOT NULL,
          embedding VECTOR(384),
          metadata JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `)
    } else {
      // Fallback: store embedding as text (JSON array) when vector extension not available
      await client.query(`
        CREATE TABLE IF NOT EXISTS knowledge_embeddings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          content TEXT NOT NULL,
          embedding TEXT,  -- Store as JSON string when vector extension unavailable
          metadata JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `)
    }
    console.log('[postgres-migrate] Knowledge embeddings table created')

    // Create an index on the embedding column for efficient similarity search
    console.log('[postgres-migrate] Creating index...')
    if (vectorAvailable) {
      try {
        await client.query(`
          CREATE INDEX IF NOT EXISTS idx_knowledge_embeddings_embedding ON knowledge_embeddings USING hnsw (embedding vector_cosine_ops)
        `)
        console.log('[postgres-migrate] HNSW index created')
      } catch (indexErr) {
        console.warn('[postgres-migrate] Could not create HNSW index:', indexErr.message)
        console.log('[postgres-migrate] Creating basic index as fallback...')
        try {
          await client.query(`
            CREATE INDEX IF NOT EXISTS idx_knowledge_embeddings_id ON knowledge_embeddings (id)
          `)
          console.log('[postgres-migrate] Basic ID index created as fallback')
        } catch (fallbackErr) {
          console.error('[postgres-migrate] Even basic index creation failed:', fallbackErr.message)
        }
      }
    } else {
      // No vector-specific index needed for text storage
      console.log('[postgres-migrate] Creating basic index for text-based embeddings...')
      try {
        await client.query(`
          CREATE INDEX IF NOT EXISTS idx_knowledge_embeddings_id ON knowledge_embeddings (id)
        `)
        console.log('[postgres-migrate] Basic ID index created')
      } catch (basicIndexErr) {
        console.error('[postgres-migrate] Basic index creation failed:', basicIndexErr.message)
      }
    }

    // Create schema_migrations table if it doesn't exist
    console.log('[postgres-migrate] Creating schema_migrations table...')
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      )
    `)
    console.log('[postgres-migrate] Schema migrations table created')

    // Check current version
    console.log('[postgres-migrate] Checking current schema version...')
    const { rows } = await client.query(
      'SELECT COALESCE(MAX(version), 0) AS v FROM schema_migrations'
    )
    let current = rows[0].v || 0
    console.log(`[postgres-migrate] Current schema version: ${current}`)

    // For now, we're just applying the initial schema as version 1
    if (current < 1) {
      console.log('[postgres-migrate] Applying schema v1...')
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES (1)'
      )
      console.log('[postgres-migrate] Applied schema v1')
      current = 1
    }

    console.log(`[postgres-migrate] Migration completed. Current version: ${current}`)
    return current
  } catch (err) {
    console.error('[postgres-migrate] Migration failed:', err)
    throw err
  } finally {
    if (client) {
      client.release()
    }
  }
}

// Function to check if PostgreSQL is available
export async function isPostgresAvailable() {
  try {
    const client = await pool.connect()
    await client.query('SELECT 1')
    client.release()
    return true
  } catch {
    return false
  }
}

// Export the pool for use in other modules
export default pool

// Run migration if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migratePostgres().catch(err => {
    console.error('[postgres-migrate] Fatal error:', err)
    process.exit(1)
  })
}