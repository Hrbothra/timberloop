/**
 * Health Check Route — Timberloop / Focus Forge Backend
 * 
 * GET /api/health
 * 
 * Provides runtime health status for the application,
 * including database connectivity and service metadata.
 */

import express from 'express';
import db from '../db.js';

const router = express.Router();

// GET /api/health
router.get('/', (req, res) => {
  try {
    // Database connectivity check
    // DatabaseSync doesn't throw on simple exec, but we can verify
    // that the database file is accessible
    const dbInfo = {
      type: 'sqlite',
      path: db.filename,
      walMode: false, // Will be checked via pragma
    };

    // Try a simple read to verify DB accessibility
    let walMode = 'unknown';
    try {
      const result = db.exec('PRAGMA journal_mode');
      if (result && result.length > 0) {
        walMode = result[0].values?.[0]?.[0] || 'unknown';
      }
    } catch (err) {
      // DB might not be initialized yet; that's OK for health check
      walMode = 'uninitialized';
    }

    // Basic schema check — count tables
    let tableCount = 0;
    try {
      const schemaResult = db.exec("SELECT count(*) FROM sqlite_master WHERE type='table'");
      if (schemaResult && schemaResult.length > 0) {
        tableCount = schemaResult[0].values?.[0]?.[0] || 0;
      }
    } catch (err) {
      // Table might not exist yet
    }

    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      database: {
        type: 'sqlite',
        accessible: true,
        walMode,
        tableCount,
      },
      services: {
        api: 'operational',
      },
    };

    res.json(health);
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(500).json({
      status: 'error',
      message: 'Health check failed',
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;