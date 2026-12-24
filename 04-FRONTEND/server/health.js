/**
 * health.js — readiness report builder.
 *
 * The route stays thin and the not-ready path (database unreachable) is
 * testable without a live Express server.
 */

/**
 * Shape the health report for the caller. Production gets status fields only;
 * database type, vector count, model provider and uptime are internal details.
 */
export function publicHealthReport(report, { isProd = false } = {}) {
  if (!isProd) return report
  return {
    status: report.status,
    service: report.service,
    db: report.db,
    timestamp: report.timestamp,
  }
}

export async function buildHealthReport({
  checkDb,
  retrieverAvailable = false,
  retrieverBackend = 'unknown',
  knowledgeVectors = 0,
  modelProvider = 'ollama-local',
  version = '0.1.0',
  uptimeSec = Math.round(process.uptime()),
  now = () => new Date().toISOString(),
}) {
  let dbStatus = 'up'
  try {
    await checkDb()
  } catch {
    dbStatus = 'down'
  }
  const ready = dbStatus === 'up'
  return {
    status: ready ? 'ok' : 'not_ready',
    service: 'timberloop-server',
    version,
    db: dbStatus,
    retriever: retrieverAvailable ? 'up' : 'down',
    retrieverBackend,
    knowledgeVectors,
    modelProvider,
    uptimeSec,
    timestamp: now(),
  }
}
