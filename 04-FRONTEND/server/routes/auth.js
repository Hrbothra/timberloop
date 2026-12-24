import { Router } from 'express'
import { verifyTurnstileToken } from '../services/turnstile.js'
import {
  buildOtpAuthUri,
  decryptMfaSecret,
  encryptMfaSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  verifyAndConsumeRecoveryCode,
  verifyTotpCode,
} from '../services/totp.js'
import {
  generateOtpCode,
  hashOtpCode,
  isValidPhone,
  normalizePhone,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  sendPhoneOtpSms,
  smsConfigured,
  verifyOtpHash,
} from '../services/phoneOtp.js'

function parseJsonArray(raw) {
  try {
    const parsed = JSON.parse(raw || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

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
    const turnstileToken = req.body?.turnstileToken || req.body?.['cf-turnstile-response']
    const ip = req.ip || req.socket?.remoteAddress || 'unknown'
    const captcha = await verifyTurnstileToken({ token: turnstileToken, expectedAction: 'signup', clientIp: ip })
    if (!captcha.ok) {
      return res.status(403).json({ error: 'captcha_failed', message: 'Human verification failed. Please retry.' })
    }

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
    const turnstileToken = req.body?.turnstileToken || req.body?.['cf-turnstile-response']
    const email = String(req.body?.email || '').trim().toLowerCase()
    const password = String(req.body?.password || '')
    const totpCode = String(req.body?.totpCode || '').trim()
    const recoveryCode = String(req.body?.recoveryCode || '').trim()
    const ip = req.ip || req.socket?.remoteAddress || 'unknown'

    const captcha = await verifyTurnstileToken({ token: turnstileToken, expectedAction: 'login', clientIp: ip })
    if (!captcha.ok) {
      return res.status(403).json({ error: 'captcha_failed', message: 'Human verification failed. Please retry.' })
    }

    const attempts = await authAttemptCount(email)
    if (attempts >= 10) return res.status(429).json({ error: 'locked', message: 'Too many failed attempts. Try again in 15 minutes.' })

    const user = email.length <= 254 ? await queryOne('SELECT * FROM users WHERE email = $1', [email]) : null
    const passwordHash = user?.password_hash || dummyPasswordHash
    const ok = password.length <= maxPasswordLength && await bcrypt.compare(password, passwordHash)
    if (!user || !ok || !user.email_verified_at) {
      await recordAuthAttempt(email, ip, false)
      return res.status(401).json({ error: 'invalid_credentials', message: 'Incorrect email or password.' })
    }

    const mfa = await queryOne('SELECT * FROM user_mfa WHERE user_id = $1', [user.id])
    if (mfa && mfa.totp_enabled) {
      if (!totpCode && !recoveryCode) {
        return res.json({ mfaRequired: true, methods: ['totp', 'recovery'] })
      }
      let mfaOk = false
      if (totpCode && mfa.totp_secret) {
        const plainSecret = decryptMfaSecret(mfa.totp_secret)
        mfaOk = verifyTotpCode(plainSecret, totpCode)
      }
      if (!mfaOk && recoveryCode) {
        const storedCodes = parseJsonArray(mfa.backup_codes_json)
        const consumed = verifyAndConsumeRecoveryCode(storedCodes, recoveryCode)
        if (consumed.ok) {
          mfaOk = true
          await execute('UPDATE user_mfa SET backup_codes_json = $1, updated_at = $2 WHERE user_id = $3',
            [JSON.stringify(consumed.remaining), new Date().toISOString(), user.id])
          writeAudit(user.id, 'mfa.recovery_code_used', req)
        }
      }
      if (!mfaOk) {
        await recordAuthAttempt(email, ip, false)
        return res.status(401).json({ error: 'invalid_mfa', message: 'Invalid verification or recovery code.' })
      }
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

  // ── Two-Factor Authentication (TOTP RFC 6238) ────────────────────────────
  router.get('/2fa/status', requireAuth, wrap(async (req, res) => {
    const mfa = await queryOne('SELECT totp_enabled, totp_pending_secret, backup_codes_json, phone_number, phone_verified_at FROM user_mfa WHERE user_id = $1', [req.user.id])
    const recoveryCodes = parseJsonArray(mfa?.backup_codes_json)
    res.json({
      enabled: Boolean(mfa?.totp_enabled),
      pending: Boolean(mfa?.totp_pending_secret && !mfa?.totp_enabled),
      recoveryCodesRemaining: recoveryCodes.length,
      phoneNumber: mfa?.phone_number || null,
      phoneVerified: Boolean(mfa?.phone_verified_at),
      smsMode: smsConfigured() ? 'twilio_sms' : (isProduction ? 'unavailable' : 'dev_preview'),
    })
  }))

  router.post('/2fa/setup', requireAuth, limit('auth'), wrap(async (req, res) => {
    const existing = await queryOne('SELECT totp_enabled FROM user_mfa WHERE user_id = $1', [req.user.id])
    if (existing?.totp_enabled) {
      return res.status(409).json({ error: 'mfa_already_enabled', message: 'Two-factor authentication is already enabled.' })
    }
    const secret = generateTotpSecret()
    const recoveryCodes = generateRecoveryCodes(8)
    const hashedCodes = recoveryCodes.map(hashRecoveryCode)
    const storedSecret = encryptMfaSecret(secret)
    const now = new Date().toISOString()

    if (existing) {
      await execute('UPDATE user_mfa SET totp_pending_secret = $1, backup_codes_json = $2, updated_at = $3 WHERE user_id = $4',
        [storedSecret, JSON.stringify(hashedCodes), now, req.user.id])
    } else {
      await execute('INSERT INTO user_mfa (user_id, totp_pending_secret, totp_enabled, backup_codes_json, updated_at) VALUES ($1, $2, 0, $3, $4)',
        [req.user.id, storedSecret, JSON.stringify(hashedCodes), now])
    }

    writeAudit(req.user.id, 'mfa.setup_started', req)
    res.json({
      secret,
      otpauthUri: buildOtpAuthUri({ secret, email: req.user.email, issuer: 'Timberloop' }),
      recoveryCodes,
    })
  }))

  router.post('/2fa/enable', requireAuth, limit('auth'), wrap(async (req, res) => {
    const code = String(req.body?.code || '').trim()
    const mfa = await queryOne('SELECT totp_pending_secret, totp_enabled FROM user_mfa WHERE user_id = $1', [req.user.id])
    if (mfa?.totp_enabled) {
      return res.status(409).json({ error: 'mfa_already_enabled', message: 'Two-factor authentication is already enabled.' })
    }
    if (!mfa?.totp_pending_secret) {
      return res.status(400).json({ error: 'mfa_not_initialized', message: 'Start 2FA setup before verifying a code.' })
    }
    const secret = decryptMfaSecret(mfa.totp_pending_secret)
    if (!verifyTotpCode(secret, code)) {
      return res.status(400).json({ error: 'invalid_totp', message: 'Invalid 6-digit authenticator code.' })
    }
    const now = new Date().toISOString()
    await execute('UPDATE user_mfa SET totp_secret = totp_pending_secret, totp_pending_secret = NULL, totp_enabled = 1, updated_at = $1 WHERE user_id = $2',
      [now, req.user.id])
    writeAudit(req.user.id, 'mfa.enabled', req)
    res.json({ enabled: true })
  }))

  router.post('/2fa/disable', requireAuth, limit('auth'), wrap(async (req, res) => {
    const password = String(req.body?.password || '')
    const code = String(req.body?.code || '').trim()
    const recoveryCode = String(req.body?.recoveryCode || '').trim()

    const user = await queryOne('SELECT password_hash FROM users WHERE id = $1', [req.user.id])
    const passwordOk = user && password.length <= maxPasswordLength && await bcrypt.compare(password, user.password_hash)
    if (!passwordOk) {
      return res.status(401).json({ error: 'invalid_credentials', message: 'Current password is incorrect.' })
    }

    const mfa = await queryOne('SELECT totp_secret, totp_enabled, backup_codes_json FROM user_mfa WHERE user_id = $1', [req.user.id])
    if (!mfa?.totp_enabled) {
      return res.json({ enabled: false })
    }

    let ok = false
    if (code && mfa.totp_secret) {
      ok = verifyTotpCode(decryptMfaSecret(mfa.totp_secret), code)
    }
    if (!ok && recoveryCode) {
      ok = verifyAndConsumeRecoveryCode(parseJsonArray(mfa.backup_codes_json), recoveryCode).ok
    }
    if (!ok) {
      return res.status(401).json({ error: 'invalid_mfa', message: 'Provide a valid 6-digit code or recovery code to disable 2FA.' })
    }

    const now = new Date().toISOString()
    await execute("UPDATE user_mfa SET totp_secret = NULL, totp_pending_secret = NULL, totp_enabled = 0, backup_codes_json = '[]', updated_at = $1 WHERE user_id = $2",
      [now, req.user.id])
    writeAudit(req.user.id, 'mfa.disabled', req)
    res.json({ enabled: false })
  }))

  // ── Phone OTP Verification ───────────────────────────────────────────────
  router.post('/phone/send-otp', requireAuth, limit('auth'), wrap(async (req, res) => {
    const phone = normalizePhone(req.body?.phone)
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'invalid_phone', message: 'Enter a valid phone number in international format (e.g. +15551234567).' })
    }

    const latest = await queryOne(
      'SELECT created_at FROM phone_otps WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [req.user.id],
    )
    if (latest?.created_at) {
      const elapsed = Date.now() - new Date(latest.created_at).getTime()
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        const retryAfterSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000)
        return res.status(429).json({ error: 'cooldown', message: `Please wait ${retryAfterSec}s before requesting another code.`, retryAfterSec })
      }
    }

    const code = generateOtpCode()
    const now = new Date().toISOString()
    const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString()
    const otpHash = hashOtpCode(code, req.user.id)

    const delivery = await sendPhoneOtpSms({ phone, code })
    if (!delivery.sent) {
      const status = delivery.reason === 'sms_not_configured' ? 503 : 502
      return res.status(status).json({ error: delivery.reason, message: 'SMS delivery is currently unavailable.' })
    }

    await execute('UPDATE phone_otps SET consumed_at = $1 WHERE user_id = $2 AND consumed_at IS NULL', [now, req.user.id])
    await execute(
      'INSERT INTO phone_otps (id, user_id, phone_number, otp_hash, attempts, expires_at, created_at) VALUES ($1, $2, $3, $4, 0, $5, $6)',
      [randomUUID(), req.user.id, phone, otpHash, expiresAt, now],
    )

    writeAudit(req.user.id, 'phone.otp_sent', req, { mode: delivery.mode })
    const payload = { sent: true, mode: delivery.mode, expiresAt, phoneNumber: phone }
    if (!isProduction && delivery.mode === 'dev_preview') {
      payload.devCode = delivery.devCode
    }
    res.json(payload)
  }))

  router.post('/phone/verify-otp', requireAuth, limit('auth'), wrap(async (req, res) => {
    const code = String(req.body?.code || '').trim()
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'invalid_otp', message: 'Enter the 6-digit verification code.' })
    }

    const row = await queryOne(
      'SELECT * FROM phone_otps WHERE user_id = $1 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1',
      [req.user.id],
    )
    if (!row) {
      return res.status(400).json({ error: 'otp_not_found', message: 'No active verification code found. Request a new code.' })
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      return res.status(400).json({ error: 'otp_expired', message: 'This verification code has expired. Request a new one.' })
    }
    if (Number(row.attempts) >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({ error: 'otp_locked', message: 'Too many incorrect attempts. Request a new verification code.' })
    }

    const ok = verifyOtpHash(row.otp_hash, code, req.user.id)
    if (!ok) {
      await execute('UPDATE phone_otps SET attempts = attempts + 1 WHERE id = $1', [row.id])
      return res.status(400).json({ error: 'invalid_otp', message: 'Incorrect verification code.' })
    }

    const now = new Date().toISOString()
    await execute('UPDATE phone_otps SET consumed_at = $1 WHERE id = $2', [now, row.id])
    const existingMfa = await queryOne('SELECT user_id FROM user_mfa WHERE user_id = $1', [req.user.id])
    if (existingMfa) {
      await execute('UPDATE user_mfa SET phone_number = $1, phone_verified_at = $2, updated_at = $2 WHERE user_id = $3',
        [row.phone_number, now, req.user.id])
    } else {
      await execute('INSERT INTO user_mfa (user_id, totp_enabled, backup_codes_json, phone_number, phone_verified_at, updated_at) VALUES ($1, 0, $2, $3, $4, $4)',
        [req.user.id, '[]', row.phone_number, now])
    }
    writeAudit(req.user.id, 'phone.verified', req)
    res.json({ verified: true, phoneNumber: row.phone_number, phoneVerifiedAt: now })
  }))

  router.delete('/phone', requireAuth, limit('auth'), wrap(async (req, res) => {
    const now = new Date().toISOString()
    await execute('UPDATE user_mfa SET phone_number = NULL, phone_verified_at = NULL, updated_at = $1 WHERE user_id = $2', [now, req.user.id])
    await execute('DELETE FROM phone_otps WHERE user_id = $1', [req.user.id])
    writeAudit(req.user.id, 'phone.removed', req)
    res.json({ removed: true })
  }))

  return router
}
