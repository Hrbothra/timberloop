/**
 * Playwright global setup: seeds a local audit account/session and writes the
 * browser storage state (HttpOnly session cookie + persisted identity) plus a
 * small metadata file for the roadmap route.
 */
import fs from 'node:fs'
import path from 'node:path'
import { seed } from './seed-auth.mjs'

export default async function globalSetup() {
  const seeded = seed()
  const origin = 'http://127.0.0.1:5173'

  const identity = {
    state: {
      isAuthenticated: true,
      email: seeded.email,
      displayName: 'Audit User',
      avatarInitial: 'A',
      joinedAt: '2026-01-01T00:00:00.000Z',
    },
    version: 0,
  }

  const storageState = {
    cookies: [
      {
        name: 'ff_session',
        value: seeded.token,
        domain: '127.0.0.1',
        path: '/',
        expires: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
        httpOnly: true,
        secure: false,
        sameSite: 'Lax',
      },
    ],
    origins: [
      {
        origin,
        localStorage: [
          { name: 'ff-user-v2', value: JSON.stringify(identity) },
          // Dismiss the cookie notice so route audits measure page content,
          // not the transient fixed banner (which has its own interaction test).
          { name: 'timberloop.consent', value: 'accepted' },
        ],
      },
    ],
  }

  const outDir = path.join(process.cwd(), 'audit')
  fs.writeFileSync(path.join(outDir, 'auth-state.json'), JSON.stringify(storageState, null, 2))
  fs.writeFileSync(
    path.join(outDir, 'audit-meta.json'),
    JSON.stringify({ goalId: seeded.goalId, email: seeded.email }, null, 2),
  )
}
