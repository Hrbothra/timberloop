// Test script to verify database connection and basic operations
import { healthCheck, getDbStats, query, queryOne } from './databaseService.js';

async function testDatabase() {
  console.log('[test] Starting database connection test...');

  // Test health check
  const health = await healthCheck();
  console.log('[test] Health check:', health);

  // Get database stats
  const stats = await getDbStats();
  console.log('[test] Database stats:', stats);

  // Test a simple query
  try {
    const result = await query('SELECT 1 as test');
    console.log('[test] Simple query result:', result.rows);
  } catch (err) {
    console.error('[test] Simple query failed:', err.message);
  }

  // Test queryOne
  try {
    const result = await queryOne('SELECT $1 as param', ['hello']);
    console.log('[test] queryOne result:', result);
  } catch (err) {
    console.error('[test] queryOne failed:', err.message);
  }

  console.log('[test] Database test completed.');
}

testDatabase().catch(console.error);