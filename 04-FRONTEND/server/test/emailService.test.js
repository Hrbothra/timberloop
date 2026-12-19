import { describe, expect, it, vi } from 'vitest'
import { createEmailService } from '../services/emailService.js'

describe('createEmailService', () => {
  it('is disabled when no SMTP settings are provided', () => {
    expect(createEmailService({})).toBeNull()
  })

  it('requires a complete SMTP configuration', () => {
    expect(() => createEmailService({ FF_SMTP_HOST: 'smtp.example.test' })).toThrow(/all required together/)
  })

  it('requires TLS and sends only the requested link', async () => {
    const sendMail = vi.fn().mockResolvedValue({})
    const createTransport = vi.fn(() => ({ sendMail, close: vi.fn() }))
    const service = createEmailService({
      FF_SMTP_HOST: 'smtp.example.test',
      FF_SMTP_PORT: '587',
      FF_SMTP_USER: 'mailer',
      FF_SMTP_PASS: 'secret',
      FF_MAIL_FROM: 'Timberloop <no-reply@example.test>',
    }, createTransport)

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ requireTLS: true, secure: false }))
    await service.sendVerification('person@example.test', 'https://app.example.test/verify-email?token=one-time')
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'person@example.test',
      text: expect.stringContaining('token=one-time'),
    }))
  })

  it('uses implicit TLS on port 465 and retries transient SMTP transport failures', async () => {
    const sendMail = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error('temporary socket failure'), { code: 'ESOCKET' }))
      .mockResolvedValueOnce({})
    const createTransport = vi.fn(() => ({ sendMail, close: vi.fn() }))
    const service = createEmailService({
      FF_SMTP_HOST: 'smtp.example.test',
      FF_SMTP_PORT: '465',
      FF_SMTP_USER: 'mailer',
      FF_SMTP_PASS: 'secret',
      FF_MAIL_FROM: 'no-reply@example.test',
    }, createTransport)

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      secure: true,
      requireTLS: false,
      disableFileAccess: true,
      disableUrlAccess: true,
    }))
    await service.sendPasswordReset('person@example.test', 'https://app.example.test/reset?token=one-time')
    expect(sendMail).toHaveBeenCalledTimes(2)
  })
})
