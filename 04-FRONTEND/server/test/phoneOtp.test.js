import { describe, expect, it } from 'vitest'
import {
  generateOtpCode,
  hashOtpCode,
  isValidPhone,
  normalizePhone,
  sendPhoneOtpSms,
  verifyOtpHash,
} from '../services/phoneOtp.js'

describe('Phone OTP service', () => {
  it('validates and normalizes E.164 phone numbers', () => {
    expect(normalizePhone('+1 (555) 123-4567')).toBe('+15551234567')
    expect(isValidPhone('+15551234567')).toBe(true)
    expect(isValidPhone('+919876543210')).toBe(true)
    expect(isValidPhone('5551234567')).toBe(false)
    expect(isValidPhone('+0123')).toBe(false)
  })

  it('generates 6-digit OTPs and verifies salted SHA-256 hashes', () => {
    const code = generateOtpCode()
    expect(code).toMatch(/^\d{6}$/)
    const hash = hashOtpCode(code, 'user-1')
    expect(verifyOtpHash(hash, code, 'user-1')).toBe(true)
    expect(verifyOtpHash(hash, code, 'user-2')).toBe(false)
    expect(verifyOtpHash(hash, '000000', 'user-1')).toBe(false)
    expect(verifyOtpHash(hash, 'abc', 'user-1')).toBe(false)
  })

  it('uses explicit dev_preview mode outside production when Twilio is unset', async () => {
    const res = await sendPhoneOtpSms({
      phone: '+15551234567',
      code: '482913',
      env: { NODE_ENV: 'development' },
    })
    expect(res).toEqual({ sent: true, mode: 'dev_preview', devCode: '482913' })
  })

  it('refuses to send in production when Twilio credentials are missing', async () => {
    const res = await sendPhoneOtpSms({
      phone: '+15551234567',
      code: '482913',
      env: { NODE_ENV: 'production' },
    })
    expect(res).toEqual({ sent: false, reason: 'sms_not_configured' })
  })

  it('sends via Twilio REST API when credentials are configured', async () => {
    let seenUrl = ''
    const res = await sendPhoneOtpSms({
      phone: '+15551234567',
      code: '482913',
      env: {
        NODE_ENV: 'production',
        TWILIO_ACCOUNT_SID: 'AC123',
        TWILIO_AUTH_TOKEN: 'tok',
        TWILIO_FROM_NUMBER: '+15550001111',
      },
      fetchImpl: async (url) => {
        seenUrl = url
        return { ok: true }
      },
    })
    expect(seenUrl).toContain('AC123/Messages.json')
    expect(res).toEqual({ sent: true, mode: 'twilio_sms' })
  })
})
