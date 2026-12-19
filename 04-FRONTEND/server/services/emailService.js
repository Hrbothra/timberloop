import nodemailer from 'nodemailer'
import { createHash } from 'node:crypto'

export function createEmailService(env = process.env, createTransport = nodemailer.createTransport) {
  const host = env.FF_SMTP_HOST
  const user = env.FF_SMTP_USER
  const pass = env.FF_SMTP_PASS
  const from = env.FF_MAIL_FROM
  if (!host && !user && !pass && !from) return null
  if (!host || !user || !pass || !from) throw new Error('SMTP host, username, password, and sender are all required together.')

  const port = Number(env.FF_SMTP_PORT || 587)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('FF_SMTP_PORT must be a valid TCP port.')

  const transport = createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    disableFileAccess: true,
    disableUrlAccess: true,
  })

  async function deliver(message) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await transport.sendMail(message)
      } catch (err) {
        if (attempt === 2 || !['ECONNECTION', 'ETIMEDOUT', 'ESOCKET'].includes(err?.code)) throw err
        await new Promise((resolve) => setTimeout(resolve, 250 * (2 ** attempt)))
      }
    }
  }

  function messageId(url) {
    return `<auth-${createHash('sha256').update(url).digest('hex')}@timberloop.local>`
  }

  return {
    async sendVerification(to, url) {
      await deliver({
        messageId: messageId(url),
        from,
        to,
        subject: 'Verify your Timberloop account',
        text: `Verify your email address by opening this link: ${url}\n\nIf you did not create this account, you can ignore this message.`,
      })
    },
    async sendPasswordReset(to, url) {
      await deliver({
        messageId: messageId(url),
        from,
        to,
        subject: 'Reset your Timberloop password',
        text: `Reset your password by opening this link: ${url}\n\nIf you did not request this change, you can ignore this message.`,
      })
    },
    close() {
      transport.close()
    },
  }
}
