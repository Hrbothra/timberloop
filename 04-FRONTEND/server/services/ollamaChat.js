const ALLOWED_ROLES = new Set(['user', 'assistant'])

const POMODORO_REJECTION_PATTERNS = [
  /\b(?:don['’]?t|do not|doesn['’]?t|does not|didn['’]?t|did not|hate|avoid|stop recommending|not for me)\b[^.!?]{0,70}\bpomodoro\b/i,
  /\bpomodoro\b[^.!?]{0,70}\b(?:doesn['’]?t work|does not work|didn['’]?t work|did not work|not for me|hate|avoid|don['’]?t want|do not want|stop recommending)\b/i,
]

const POMODORO_REJECTION_CONSTRAINT = [
  'Explicit user preference: Pomodoro was rejected.',
  'Do not suggest Pomodoro, timers, or fixed-duration work intervals as an alternative.',
  'Choose a materially different, task-based approach unless the user explicitly changes this preference.',
].join(' ')

function latestPomodoroRejection(history, latestUserMessage) {
  const userTurns = [
    ...history.filter((message) => message?.role === 'user' && typeof message.content === 'string'),
    { role: 'user', content: latestUserMessage },
  ]
  const lastMention = [...userTurns].reverse().find((message) => /\bpomodoro\b/i.test(message.content))
  return Boolean(lastMention && POMODORO_REJECTION_PATTERNS.some((pattern) => pattern.test(lastMention.content)))
}

export function buildOllamaMessages({
  systemPrompt,
  retrievalContext,
  userContext,
  history = [],
  latestUserMessage,
  maxHistory = 11,
}) {
  const messages = [{ role: 'system', content: systemPrompt }]
  if (typeof retrievalContext === 'string' && retrievalContext.trim()) {
    messages.push({ role: 'system', content: `Knowledge context:\n${retrievalContext.trim()}` })
  }

  if (typeof userContext === 'string' && userContext.trim()) {
    messages.push({ role: 'system', content: `User context:\n${userContext.trim()}` })
  }

  const historyLimit = Number.isFinite(maxHistory) ? Math.max(0, Math.floor(maxHistory)) : 11
  const filteredHistory = history
    .filter((message) =>
      message &&
      ALLOWED_ROLES.has(message.role) &&
      typeof message.content === 'string' &&
      message.content.trim()
    )
  const safeHistory = historyLimit === 0 ? [] : filteredHistory.slice(-historyLimit)

  messages.push(...safeHistory)
  if (latestPomodoroRejection(safeHistory, latestUserMessage)) {
    messages.push({ role: 'system', content: POMODORO_REJECTION_CONSTRAINT })
  }
  messages.push({ role: 'user', content: latestUserMessage })
  return messages
}

export async function generateOllamaReply({
  baseUrl,
  model,
  messages,
  fetchImpl = fetch,
  timeoutMs = 90_000,
}) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        think: false,
        options: { temperature: 0.4, num_predict: 256 },
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`Ollama request failed (${response.status})`)
    }

    const data = await response.json()
    const content = data?.message?.content
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('Ollama returned an empty assistant response')
    }
    return content.trim()
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * Stream an Ollama chat reply. Yields text chunks as they arrive.
 * Ollama streams newline-delimited JSON objects with `message.content`.
 */
export async function* streamOllamaReply({
  baseUrl,
  model,
  messages,
  fetchImpl = fetch,
  timeoutMs = 90_000,
}) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        think: false,
        options: { temperature: 0.4, num_predict: 256 },
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`Ollama request failed (${response.status})`)
    }
    if (!response.body) {
      throw new Error('Ollama returned no response stream')
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newline = buffer.indexOf('\n')
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        if (line) {
          let json = null
          try {
            json = JSON.parse(line)
          } catch {
            json = null
          }
          const piece = json?.message?.content
          if (typeof piece === 'string' && piece) yield piece
        }
        newline = buffer.indexOf('\n')
      }
    }
    const tail = buffer.trim()
    if (tail) {
      try {
        const piece = JSON.parse(tail)?.message?.content
        if (typeof piece === 'string' && piece) yield piece
      } catch {
        // Ignore a partial JSON tail from a cut connection.
      }
    }
  } finally {
    clearTimeout(timeout)
  }
}
