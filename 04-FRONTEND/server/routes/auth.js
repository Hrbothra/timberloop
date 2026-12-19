import { Router } from 'express'

/** Register the authentication HTTP boundary with its infrastructure injected. */
export function createAuthRouter(deps) {
  const router = Router()
  const {
    guardOrigin, limit, wrap, requireAuth, emailService, verificationAck,
    emailPattern, maxPasswordLength, dummyPasswordHash, bcrypt, randomUUID,
    queryOne, execute, withTransaction, createAuthToken, hashAuthToken,
    isAuthToken, hashSessionToken, tokenTtlMs, authTokenTtlMs, isProduction,
    publicUser, publicAccount, getAccount, setSessionCookie, csrfCookie,
    resetRateLimit, authAttemptCount, recordAuthAttempt, writeAudit, log,
    makeEmailLink,
  } = deps

  function sendAuthEmail(method, email, kind, token) {
    void emailService[method](email, makeEmailLink(kind, token)).catch((err) => {
      log('error', 'auth_email_delivery_failed', { kind, code: err?.code, responseCode: err?.responseCode })
    })
  }

  function isUniqueEmailError(err) {
    return err?.code === '23505' || err?.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE'
  }

  async function consumeAuthToken(token, purpose, apply) {
    return withTransaction(async (client) => {
      const result = await client.query(`SELECT id, user_id FROM auth_tokens
        WHERE token_hash = $1 AND purpose = $2 AND consumed_at IS NULL AND expires_at > NOW()`,
      [hashAuthToken(token), purpose])
      const row = result.rows?.[0]
      if (!row) return null

      const consumed = await client.query(`UPDATE auth_tokens SET consumed_at = $1
        WHERE id = $2 AND consumed_at IS NULL`, [new Date().toISOString(), row.id])
      if (consumed.rowCount !== 1) return null

      await apply(client, row.user_id)
      return row.user_id
    })
  }

  router.post('/register', guardOrigin, limit('auth'), wrap(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const username = String(req.body?.username || '').trim() || email.split('@')[0] || 'user'
    const password = String(req.body?.password || '')

    if (!emailPattern.test(email) || email.length > 254) return res.status(400).json({ error: 'invalid_email', message: 'A valid email is required.' })
    if (username.length > 80) return res.status(400).json({ error: 'invalid_username', message: 'Username must be 80 characters or fewer.' })
    if (password.length < 8 || password.length > maxPasswordLength) return res.status(400).json({ error: 'weak_password', message: `Password must be 8 to ${maxPasswordLength} characters.` })

    const existing = await queryOne('SELECT id FROM users WHERE email = $1', [email])
    if (existing) {
      if (emailService) {
        await bcrypt.hash(password, 12)
        return res.status(202).json({ verificationRequired: true, message: verificationAck })
      }
      return res.status(409).json({ error: 'email_taken', message: 'An account with that email already exists.' })
    }

    const userId = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
    const accountId = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
    const passwordHash = await bcrypt.hash(password, 12)
    const now = new Date().toISOString()
    const token = emailService ? createAuthToken() : null
    const tokenExpiresAt = new Date(Date.now() + authTokenTtlMs).toISOString()
    const sessionToken = emailService ? null : createAuthToken()
    const sessionExpiresAt = new Date(Date.now() + tokenTtlMs).toISOString()

    try {
      await withTransaction(async (client) => {
        await client.query(`INSERT INTO users (id, email, password_hash, username, email_verified_at, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [userId, email, passwordHash, username, emailService ? null : now, now, now])
        await client.query(`INSERT INTO accounts (id, user_id, email, username, xp, cosmetic_currency, wither, created_at, updated_at) VALUES ($1, $2, $3, $4, 0, 0, 0, $5, $6)`,
          [accountId, userId, email, username, now, now])
        if (token) {
          await client.query(`INSERT INTO auth_tokens (id, user_id, purpose, token_hash, expires_at, created_at) VALUES ($1, $2, 'email_verification', $3, $4, $5)`,
            [randomUUID(), userId, hashAuthToken(token), tokenExpiresAt, now])
        } else {
          await client.query(`INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES ($1, $2, $3, $4, $5)`,
            [randomUUID(), userId, hashSessionToken(sessionToken), now, sessionExpiresAt])
        }
      })
    } catch (err) {
      if (emailService && isUniqueEmailError(err)) return res.status(202).json({ verificationRequired: true, message: verificationAck })
      log('error', 'auth_register_failed', { code: err?.code })
      return res.status(500).json({ error: 'server_error', message: 'Could not create account.' })
    }

    if (token) {
      writeAudit(userId, 'register_pending_verification', req)
      res.status(202).json({ verificationRequired: true, message: verificationAck })
      sendAuthEmail('sendVerification', email, 'verify', token)
      return
    }

    const user = publicUser(await queryOne('SELECT * FROM users WHERE id = $1', [userId]))
    const account = publicAccount(await getAccount(userId))
    setSessionCookie(res, sessionToken, sessionExpiresAt, req.cookies && req.cookies[csrfCookie])
    log('info', 'auth.register', { userId })
    writeAudit(userId, 'register', req)
    const response = { user, account }
    if (!isProduction && process.env.FF_EXPOSE_BEARER === 'on') response.token = sessionToken
    res.status(201).json(response)
  }))

  router.post('/login', guardOrigin, limit('auth'), wrap(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const password = String(req.body?.password || '')
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const attempts = await authAttemptCount(email)
    if (attempts >= 10) return res.status(429).json({ error: 'locked', message: 'Too many failed attempts. Try again in 15 minutes.' })

    const user = email.length <= 254 ? await queryOne('SELECT * FROM users WHERE email = $1', [email]) : null
    const passwordHash = user?.password_hash || dummyPasswordHash
    const ok = password.length <= maxPasswordLength && await bcrypt.compare(password, passwordHash)
    if (!user || !ok || !user.email_verified_at) {
      await recordAuthAttempt(email, ip, false)
      return res.status(401).json({ error: 'invalid_credentials', message: 'Incorrect email or password.' })
    }

    await execute('DELETE FROM auth_attempts WHERE email = $1', [email])
    resetRateLimit('auth', `auth:${ip}`)
    const token = createAuthToken()
    const now = new Date().toISOString()
    const expiresAt = new Date(Date.now() + tokenTtlMs).toISOString()
    await execute('INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES ($1, $2, $3, $4, $5)',
      [randomUUID(), user.id, hashSessionToken(token), now, expiresAt])

    setSessionCookie(res, token, expiresAt, req.cookies && req.cookies[csrfCookie])
    writeAudit(user.id, 'login', req)
    log('info', 'auth.login', { userId: user.id })
    const response = { user: publicUser(user), account: publicAccount(await getAccount(user.id)), expiresAt }
    if (!isProduction && process.env.FF_EXPOSE_BEARER === 'on') response.token = token
    res.json(response)
  }))

  router.post('/verify-email', guardOrigin, limit('auth'), wrap(async (req, res) => {
    const token = req.body?.token
    if (!isAuthToken(token)) return res.status(400).json({ error: 'invalid_token', message: 'This link is invalid or expired.' })
    const userId = await consumeAuthToken(token, 'email_verification', async (client, id) => {
      const now = new Date().toISOString()
      await client.query('UPDATE users SET email_verified_at = $1, updated_at = $1 WHERE id = $2 AND email_verified_at IS NULL', [now, id])
      await client.query("UPDATE auth_tokens SET consumed_at = $1 WHERE user_id = $2 AND purpose = 'email_verification' AND consumed_at IS NULL", [now, id])
    })
    if (!userId) return res.status(400).json({ error: 'invalid_token', message: 'This link is invalid or expired.' })
    writeAudit(userId, 'email_verified', req)
    res.json({ verified: true })
  }))

  router.post('/resend-verification', guardOrigin, limit('auth'), wrap(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase()
    let token = null
    if (emailService && emailPattern.test(email) && email.length <= 254) {
      const user = await queryOne('SELECT id FROM users WHERE email = $1 AND email_verified_at IS NULL', [email])
      if (user) {
        token = createAuthToken()
        const now = new Date().toISOString()
        const expiresAt = new Date(Date.now() + authTokenTtlMs).toISOString()
        await execute(`INSERT INTO auth_tokens (id, user_id, purpose, token_hash, expires_at, created_at)
          VALUES ($1, $2, 'email_verification', $3, $4, $5)`, [randomUUID(), user.id, hashAuthToken(token), expiresAt, now])
      }
    }
    res.status(202).json({ message: verificationAck })
    if (token) sendAuthEmail('sendVerification', email, 'verify', token)
  }))

  router.post('/forgot-password', guardOrigin, limit('auth'), wrap(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase()
    let token = null
    if (emailService && emailPattern.test(email) && email.length <= 254) {
      const user = await queryOne('SELECT id FROM users WHERE email = $1 AND email_verified_at IS NOT NULL', [email])
      if (user) {
        token = createAuthToken()
        const now = new Date().toISOString()
        const expiresAt = new Date(Date.now() + authTokenTtlMs).toISOString()
        await execute(`INSERT INTO auth_tokens (id, user_id, purpose, token_hash, expires_at, created_at)
          VALUES ($1, $2, 'password_reset', $3, $4, $5)`, [randomUUID(), user.id, hashAuthToken(token), expiresAt, now])
      }
    }
    res.status(202).json({ message: verificationAck })
    if (token) sendAuthEmail('sendPasswordReset', email, 'reset', token)
  }))

  router.post('/reset-password', guardOrigin, limit('auth'), wrap(async (req, res) => {
    const token = req.body?.token
    const password = String(req.body?.password || '')
    if (!isAuthToken(token) || password.length < 8 || password.length > maxPasswordLength) {
      return res.status(400).json({ error: 'invalid_reset', message: 'The link or password is invalid.' })
    }
    const passwordHash = await bcrypt.hash(password, 12)
    const userId = await consumeAuthToken(token, 'password_reset', async (client, id) => {
      const now = new Date().toISOString()
      await client.query('UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3', [passwordHash, now, id])
      await client.query('UPDATE sessions SET revoked_at = $1 WHERE user_id = $2 AND revoked_at IS NULL', [now, id])
      await client.query("UPDATE auth_tokens SET consumed_at = $1 WHERE user_id = $2 AND purpose = 'password_reset' AND consumed_at IS NULL", [now, id])
    })
    if (!userId) return res.status(400).json({ error: 'invalid_reset', message: 'The link or password is invalid.' })
    writeAudit(userId, 'password_reset', req)
    res.json({ reset: true })
  }))

  router.post('/logout', requireAuth, limit('auth'), wrap(async (req, res) => {
    await execute('UPDATE sessions SET revoked_at = $1 WHERE token_hash = $2 AND revoked_at IS NULL',
      [new Date().toISOString(), hashSessionToken(req.token)])
    res.clearCookie('ff_session', { httpOnly: true, sameSite: 'lax', path: '/', secure: isProduction })
    res.clearCookie(csrfCookie, { sameSite: 'lax', path: '/', secure: isProduction })
    res.json({ success: true })
  }))

  return router
}
