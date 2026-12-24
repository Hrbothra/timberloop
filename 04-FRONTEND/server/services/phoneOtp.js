/**
 * phoneOtp.js — E.164 validation, CSPRNG 6-digit OTP generation/hashing,
 * and SMS delivery adapter (Twilio REST API via native fetch, or explicit
 * dev_preview mode outside production when Twilio credentials are unset).
 */

import { createHash, randomInt, timingSafeEqual } from 'node:crypto'

export const E164_PATTERN = /^\+[1-9]\d{7,14}$/
export const OTP_TTL_MS = 5 * 60 * 1000 // 5 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000 // 60 seconds
export const OTP_MAX_ATTEMPTS = 5

export function normalizePhone(raw) {
  return String(raw || '').trim().replace(/[\s()-]+/g, '')
}

export function isValidPhone(phone) {
  return E164_PATTERN.test(normalizePhone(phone))
}

export function generateOtpCode() {
  return String(randomInt(100000, 1000000))
}

export function hashOtpCode(code, salt = '') {
  return createHash('sha256').update(`${salt}:${String(code || '').trim()}`).digest('hex')
}

export function verifyOtpHash(expectedHash, inputCode, salt = '') {
  const normalized = String(inputCode || '').trim()
  if (!/^\d{6}$/.test(normalized)) return false
  if (!/^[a-f0-9]{64}$/i.test(String(expectedHash || ''))) return false
  const a = Buffer.from(expectedHash, 'hex')
  const b = Buffer.from(hashOtpCode(normalized, salt), 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function smsConfigured(env = process.env) {
  return Boolean(
    String(env.TWILIO_ACCOUNT_SID || '').trim() &&
    String(env.TWILIO_AUTH_TOKEN || '').trim() &&
    String(env.TWILIO_FROM_NUMBER || '').trim(),
  )
}

export async function sendPhoneOtpSms({ phone, code, env = process.env, fetchImpl = fetch }) {
  const to = normalizePhone(phone)
  if (!isValidPhone(to)) {
    return { sent: false, reason: 'invalid_phone' }
  }

  if (!smsConfigured(env)) {
    if (env.NODE_ENV === 'production') {
      return { sent: false, reason: 'sms_not_configured' }
    }
    return { sent: true, mode: 'dev_preview', devCode: code }
  }

  const sid = String(env.TWILIO_ACCOUNT_SID).trim()
  const token = String(env.TWILIO_AUTH_TOKEN).trim()
  const from = String(env.TWILIO_FROM_NUMBER).trim()
  const authHeader = Buffer.from(`${sid}:${token}`).toString('base64')
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        To: to,
        From: from,
        Body: `Your Timberloop verification code is ${code}. It expires in 5 minutes.`,
      }),
    })
    if (!res.ok) {
      return { sent: false, reason: `sms_http_${res.status}` }
    }
    return { sent: true, mode: 'twilio_sms' }
  } catch {
    return { sent: false, reason: 'sms_network_error' }
  }
}
