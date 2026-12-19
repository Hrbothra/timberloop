import { describe, it, expect, beforeEach } from 'vitest'

const { useAccountsStore } = await import('../State/accountsStore.js')

const EMAIL = 'migrate@example.com'
const PASSWORD = 'correct horse battery staple'

/** The exact hash the pre-migration store used: SHA-256(`${salt}:${password}`). */
async function legacyHash(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

const accountFor = (email = EMAIL) => useAccountsStore.getState().accounts[email]

const register = (email = EMAIL, password = PASSWORD, displayName = 'Tester') =>
  useAccountsStore.getState().register({ email, password, displayName })

const verify = (email = EMAIL, password = PASSWORD) =>
  useAccountsStore.getState().verify({ email, password })

describe('accountsStore password hashing', () => {
  beforeEach(() => {
    useAccountsStore.setState({ accounts: {} })
    localStorage.clear()
  })

  it('stores PBKDF2-SHA256 records, never the password', async () => {
    const result = await register()
    expect(result.ok).toBe(true)

    const account = accountFor()
    expect(account.algorithm).toBe('PBKDF2-SHA256')
    expect(account.iterations).toBe(600_000)
    expect(account.salt).toMatch(/^[0-9a-f]{32}$/)
    expect(account.hash).toMatch(/^[0-9a-f]{64}$/)
    // It must not be the old salted single-SHA-256 digest.
    expect(account.hash).not.toBe(await legacyHash(PASSWORD, account.salt))
    expect(JSON.stringify(account)).not.toContain(PASSWORD)
  })

  it('uses a unique salt and digest for the same password', async () => {
    await register('one@example.com', PASSWORD)
    await register('two@example.com', PASSWORD)

    const one = accountFor('one@example.com')
    const two = accountFor('two@example.com')
    expect(one.salt).not.toBe(two.salt)
    expect(one.hash).not.toBe(two.hash)
  })

  it('verifies only the correct password', async () => {
    await register()

    await expect(verify()).resolves.toMatchObject({ ok: true })
    await expect(verify(EMAIL, 'wrong password')).resolves.toMatchObject({ ok: false })
  })

  it('rehashes a legacy salted-SHA-256 account on successful sign-in', async () => {
    const salt = 'ab'.repeat(16)
    const hash = await legacyHash(PASSWORD, salt)
    useAccountsStore.setState({
      accounts: {
        [EMAIL]: {
          displayName: 'Legacy',
          salt,
          hash,
          createdAt: '2024-01-01T00:00:00.000Z',
        },
      },
    })

    const result = await verify()
    expect(result).toMatchObject({ ok: true, displayName: 'Legacy' })

    const migrated = accountFor()
    expect(migrated.algorithm).toBe('PBKDF2-SHA256')
    expect(migrated.iterations).toBe(600_000)
    expect(migrated.salt).not.toBe(salt)
    expect(migrated.hash).not.toBe(hash)
    expect(migrated.displayName).toBe('Legacy')
    expect(migrated.createdAt).toBe('2024-01-01T00:00:00.000Z')

    // The upgraded record still verifies and is no longer legacy.
    await expect(verify()).resolves.toMatchObject({ ok: true })
  })

  it('hydrates legacy persisted accounts and writes the upgrade back to storage', async () => {
    const salt = '12'.repeat(16)
    const hash = await legacyHash(PASSWORD, salt)
    localStorage.setItem(
      'ff-accounts-v1',
      JSON.stringify({
        state: {
          accounts: {
            [EMAIL]: { displayName: 'Persisted', salt, hash, createdAt: '2024-01-01T00:00:00.000Z' },
          },
        },
        version: 0,
      }),
    )

    await useAccountsStore.persist.rehydrate()
    expect(accountFor().algorithm).toBeUndefined()

    await expect(verify()).resolves.toMatchObject({ ok: true, displayName: 'Persisted' })

    const stored = JSON.parse(localStorage.getItem('ff-accounts-v1'))
    const saved = stored.state.accounts[EMAIL]
    expect(saved.algorithm).toBe('PBKDF2-SHA256')
    expect(saved.iterations).toBe(600_000)
    expect(saved.hash).not.toBe(hash)
  })

  it('does not touch a legacy record when the password is wrong', async () => {
    const salt = 'cd'.repeat(16)
    const hash = await legacyHash(PASSWORD, salt)
    useAccountsStore.setState({
      accounts: {
        [EMAIL]: { displayName: 'Legacy', salt, hash, createdAt: new Date().toISOString() },
      },
    })

    await expect(verify(EMAIL, 'wrong password')).resolves.toMatchObject({ ok: false })

    const unchanged = accountFor()
    expect(unchanged.algorithm).toBeUndefined()
    expect(unchanged.salt).toBe(salt)
    expect(unchanged.hash).toBe(hash)
  })

  it('rejects a tampered PBKDF2 record instead of trusting its iteration count', async () => {
    useAccountsStore.setState({
      accounts: {
        [EMAIL]: {
          displayName: 'Tampered',
          algorithm: 'PBKDF2-SHA256',
          iterations: 5,
          salt: 'ef'.repeat(16),
          hash: '00'.repeat(32),
          createdAt: new Date().toISOString(),
        },
      },
    })

    await expect(verify()).resolves.toMatchObject({ ok: false })
  })

  it('caps local password length before deriving', async () => {
    const result = await register(EMAIL, 'x'.repeat(129))
    expect(result.ok).toBe(false)
    expect(accountFor()).toBeUndefined()
  })
})
