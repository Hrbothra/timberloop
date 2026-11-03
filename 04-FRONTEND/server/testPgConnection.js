// Test script to verify PostgreSQL connection
import { Pool } from 'pg'
import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
config({ path: path.join(__dirname, '.env') })

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || '',
})

async function testConnection() {
  console.log('[pg-test] Testing PostgreSQL connection...')

  try {
    // Test basic connection
    const client = await pool.connect()
    console.log('[pg-test] Connected to PostgreSQL server')

    // Check if we can query
    const versionRes = await client.query('SELECT version()')
    console.log('[pg-test] PostgreSQL version:', versionRes.rows[0].version)

    // Check what databases exist
    const dbsRes = await client.query('SELECT datname FROM pg_database WHERE datistemplate = false')
    console.log('[pg-test] Available databases:', dbsRes.rows.map(r => r.datname))

    // Check if our target database exists
    const dbExists = dbsRes.rows.some(r => r.datname === process.env.DB_NAME)
    console.log(`[pg-test] Target database '${process.env.DB_NAME}' exists:`, dbExists)

    if (!dbExists) {
      console.log(`[pg-test] Creating database '${process.env.DB_NAME}'...`)
      // Need to disconnect from current database to create a new one
      await client.query(`CREATE DATABASE "${process.env.DB_NAME}"`)
      console.log(`[pg-test] Database '${process.env.DB_NAME}' created`)
    }

    client.release()

    // Now test connection to the specific database
    const dbPool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 5432),
      database: process.env.DB_NAME || 'timberloop',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASS || '',
    })

    const dbClient = await dbPool.connect()
    console.log('[pg-test] Connected to target database')

    // Test a simple query
    const testRes = await dbClient.query('SELECT 1 as test')
    console.log('[pg-test] Test query result:', testRes.rows[0])

    dbClient.release()
    await dbPool.end()

    console.log('[pg-test] All tests passed!')
  } catch (err) {
    console.error('[pg-test] Error:', err)
    console.error('[pg-test] Error stack:', err.stack)
  } finally {
    await pool.end()
  }
}

testConnection()