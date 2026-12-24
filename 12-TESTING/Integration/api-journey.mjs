const baseUrl = process.env.API_BASE_URL || 'http://127.0.0.1:3001'
const failures = []

function check(name, condition) {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`)
  if (!condition) failures.push(name)
}

function createClient() {
  const cookies = new Map()
  return async (path, options = {}) => {
    const headers = new Headers(options.headers)
    if (cookies.size) headers.set('Cookie', [...cookies].map(([key, value]) => `${key}=${value}`).join('; '))
    const csrf = cookies.get('timberloop-csrf') || cookies.get('focus-forge-csrf')
    if (csrf && options.method && options.method !== 'GET') headers.set('X-CSRF-Token', csrf)
    const response = await fetch(new URL(path, baseUrl), { ...options, headers })
    const setCookies = response.headers.getSetCookie?.() || []
    for (const value of setCookies) {
      const firstPair = value.split(';', 1)[0]
      const separator = firstPair.indexOf('=')
      if (separator > 0) cookies.set(firstPair.slice(0, separator), firstPair.slice(separator + 1))
    }
    const contentType = response.headers.get('content-type') || ''
    const body = contentType.includes('application/json') ? await response.json() : null
    return { response, body }
  }
}

function json(data) {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}

const health = await fetch(new URL('/api/health', baseUrl))
check('database readiness health', health.status === 200 && (await health.json()).status === 'ok')

const anonymous = createClient()
const unauthorized = await anonymous('/api/stats/summary')
check('private data rejects an anonymous request', unauthorized.response.status === 401)

const first = createClient()
const email = `journey-${Date.now()}@example.test`
const registered = await first('/api/auth/register', json({ email, username: 'journey', password: 'JourneyPass!234' }))
check('registration creates an account', registered.response.status === 201)
check('session token is not returned in JSON', registered.body?.token === undefined)

const started = await first('/api/session/start', json({ durationMinutes: 25 }))
check('authenticated session can start', started.response.status === 201 && Boolean(started.body?.session?.id))

const badStart = await first('/api/session/start', json({ durationMinutes: 999, mode: 42 }))
check('session start rejects out-of-range payloads', badStart.response.status === 400 && badStart.body?.error === 'invalid_payload')

const csrfRejected = await fetch(new URL('/api/session/start', baseUrl), {
  method: 'POST',
  headers: { Cookie: [...[]].join('; '), 'Content-Type': 'application/json' },
  body: JSON.stringify({ durationMinutes: 25 }),
})
check('session start rejects a missing CSRF token', csrfRejected.status === 403)

const second = createClient()
const secondRegistration = await second('/api/auth/register', json({
  email: `journey-other-${Date.now()}@example.test`,
  username: 'journey-other',
  password: 'JourneyPass!234',
}))
const foreignSession = await second(`/api/session/${started.body?.session?.id}`)
check('another account cannot read the first account session', secondRegistration.response.status === 201 && foreignSession.response.status === 404)

const foreignOrigin = await fetch(new URL('/api/auth/login', baseUrl), {
  method: 'POST',
  headers: { Origin: 'https://attacker.invalid', 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'JourneyPass!234' }),
})
check('auth bootstrap rejects a foreign origin', foreignOrigin.status === 403)

const oversized = await fetch(new URL('/api/auth/login', baseUrl), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ padding: 'x'.repeat(110_000) }),
})
check('oversized JSON is rejected', oversized.status === 413)

const goal = await first('/api/goals', json({ title: 'Journey goal', description: 'Ship the coach context', priority: 2 }))
const goalId = goal.body?.goal?.id
check('goal can be created', goal.response.status === 201 && Boolean(goalId))
const roadmap = goalId ? await first(`/api/goals/${goalId}/roadmap`, json({})) : null
const roadmapId = roadmap?.body?.roadmap?.id
const node = roadmapId ? await first(`/api/roadmaps/${roadmapId}/nodes`, json({ title: 'First concrete step' })) : null
check('roadmap step can be added', Boolean(node?.body?.node?.id))
const goals = await first('/api/goals')
const listed = goals.body?.goals?.find((g) => g.id === goalId)
check('goal list includes roadmap step progress', listed?.node_count === 1 && listed?.completed_node_count === 0)
const coachContext = await first('/api/coach/context')
const contextGoal = coachContext.body?.goals?.find((g) => g.id === goalId)
check('coach context lists the goal and next step', contextGoal?.nextStep?.title === 'First concrete step' && contextGoal?.progressPct === 0)
const conversation = await first('/api/chat/conversation', json({ title: 'Journey coach' }))
const chat = await first('/api/chat/message', json({ conversationId: conversation.body?.conversation?.id, content: 'What should I work on next?' }))
const replyText = chat.body?.assistantMessage?.content || ''
check('coach reply names the goal and next step', chat.response.status === 201 && replyText.includes('Journey goal') && replyText.includes('First concrete step'))

if (failures.length) {
  console.error(`API journey failed ${failures.length} check(s): ${failures.join(', ')}`)
  process.exitCode = 1
} else {
  console.log('API journey passed.')
}
