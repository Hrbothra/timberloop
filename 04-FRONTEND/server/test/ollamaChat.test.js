import { describe, expect, it, vi } from 'vitest'
import { buildOllamaMessages, generateOllamaReply, streamOllamaReply } from '../services/ollamaChat.js'
import { COACH_SYSTEM } from '../services/coachPrompt.js'

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => typeof body === 'string' ? JSON.parse(body) : body,
})

describe('Ollama chat request', () => {
  it('protects user-rejected strategies and preserves the six coaching fields', () => {
    expect(COACH_SYSTEM).toContain('Mental Health, Study Tips and Productivity, Time Management, Goals, Help, Health')
    expect(COACH_SYSTEM).toMatch(/rejects a recommendation/i)
    expect(COACH_SYSTEM).toMatch(/near-equivalent|equivalent method/i)
    expect(COACH_SYSTEM).toMatch(/reject Pomodoro, avoid timer-based work intervals/i)
  })

  it('builds ordered context and keeps the latest user turn in the history window', () => {
    const history = Array.from({ length: 14 }, (_, index) => ({
      role: index % 2 ? 'assistant' : 'user',
      content: `turn-${index}`,
    }))
    const messages = buildOllamaMessages({
      systemPrompt: 'coach system prompt',
      retrievalContext: 'focus context',
      history,
      latestUserMessage: 'current question',
      maxHistory: 4,
    })

    expect(messages).toEqual([
      { role: 'system', content: 'coach system prompt' },
      { role: 'system', content: 'Knowledge context:\nfocus context' },
      ...history.slice(-4),
      { role: 'user', content: 'current question' },
    ])
  })

  it('adds user goal context after knowledge context and before history', () => {
    const messages = buildOllamaMessages({
      systemPrompt: 'coach',
      retrievalContext: 'focus context',
      userContext: 'Active goals:\n- "Pass exam" at 50%',
      history: [{ role: 'assistant', content: 'prior answer' }],
      latestUserMessage: 'next?',
    })

    expect(messages[1]).toEqual({ role: 'system', content: 'Knowledge context:\nfocus context' })
    expect(messages[2]).toEqual({ role: 'system', content: 'User context:\nActive goals:\n- "Pass exam" at 50%' })
    expect(messages[3]).toEqual({ role: 'assistant', content: 'prior answer' })
    expect(messages[4]).toEqual({ role: 'user', content: 'next?' })
  })

  it('omits empty user context', () => {
    const messages = buildOllamaMessages({
      systemPrompt: 'coach',
      userContext: '   ',
      latestUserMessage: 'question',
    })
    expect(messages).toEqual([
      { role: 'system', content: 'coach' },
      { role: 'user', content: 'question' },
    ])
  })

  it('omits empty retrieval context and filters unsupported history roles', () => {
    const messages = buildOllamaMessages({
      systemPrompt: 'coach',
      history: [
        { role: 'tool', content: 'ignore me' },
        { role: 'assistant', content: 'prior answer' },
      ],
      latestUserMessage: 'question',
    })

    expect(messages).toEqual([
      { role: 'system', content: 'coach' },
      { role: 'assistant', content: 'prior answer' },
      { role: 'user', content: 'question' },
    ])
  })

  it('supports a zero-history window', () => {
    const messages = buildOllamaMessages({
      systemPrompt: 'coach',
      history: [{ role: 'assistant', content: 'old answer' }],
      latestUserMessage: 'question',
      maxHistory: 0,
    })

    expect(messages).toEqual([
      { role: 'system', content: 'coach' },
      { role: 'user', content: 'question' },
    ])
  })

  it('places an explicit rejected-strategy constraint next to the latest user turn', () => {
    const messages = buildOllamaMessages({
      systemPrompt: 'coach',
      history: [{ role: 'user', content: 'Pomodoro does not work for me.' }],
      latestUserMessage: 'Suggest a different approach.',
    })

    expect(messages.slice(-2)).toEqual([
      {
        role: 'system',
        content: expect.stringContaining('Do not suggest Pomodoro, timers, or fixed-duration work intervals'),
      },
      { role: 'user', content: 'Suggest a different approach.' },
    ])
  })

  it('lets a later explicit user reversal replace the previous rejection', () => {
    const messages = buildOllamaMessages({
      systemPrompt: 'coach',
      history: [{ role: 'user', content: 'Pomodoro does not work for me.' }],
      latestUserMessage: 'Actually, I want to try Pomodoro again.',
    })

    expect(messages.some((message) => message.content.includes('Explicit user preference: Pomodoro was rejected.'))).toBe(false)
  })

  it('sends a non-streaming request with thinking disabled and returns assistant content', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({
      message: { role: 'assistant', content: 'Start with one small task.' },
    }))

    await expect(generateOllamaReply({
      baseUrl: 'http://127.0.0.1:11434/',
      model: 'lfm3-vl:latest',
      messages: [{ role: 'user', content: 'How do I start?' }],
      fetchImpl,
    })).resolves.toBe('Start with one small task.')

    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toBe('http://127.0.0.1:11434/api/chat')
    expect(JSON.parse(options.body)).toMatchObject({
      model: 'lfm3-vl:latest',
      stream: false,
      think: false,
      messages: [{ role: 'user', content: 'How do I start?' }],
    })
  })

  it('rejects empty model output rather than persisting a fake reply', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({
      message: { role: 'assistant', content: '', thinking: 'internal only' },
    }))

    await expect(generateOllamaReply({
      baseUrl: 'http://localhost:11434',
      model: 'example',
      messages: [],
      fetchImpl,
    })).rejects.toThrow('Ollama returned an empty assistant response')
  })

  it('surfaces Ollama HTTP errors for the route to handle honestly', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse('model not found', 404))

    await expect(generateOllamaReply({
      baseUrl: 'http://localhost:11434',
      model: 'missing',
      messages: [],
      fetchImpl,
    })).rejects.toThrow('Ollama request failed (404)')
  })

  it('streams newline-delimited Ollama chunks and asks for stream=true', async () => {
    const lines = [
      JSON.stringify({ message: { content: 'Start ' } }),
      JSON.stringify({ message: { content: 'small.' } }),
      JSON.stringify({ done: true }),
    ].join('\n') + '\n'
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(lines.slice(0, 12)))
        controller.enqueue(new TextEncoder().encode(lines.slice(12)))
        controller.close()
      },
    })
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200, body })

    const chunks = []
    for await (const chunk of streamOllamaReply({
      baseUrl: 'http://127.0.0.1:11434/',
      model: 'lfm3-vl:latest',
      messages: [{ role: 'user', content: 'How do I start?' }],
      fetchImpl,
    })) {
      chunks.push(chunk)
    }

    expect(chunks.join('')).toBe('Start small.')
    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toBe('http://127.0.0.1:11434/api/chat')
    expect(JSON.parse(options.body)).toMatchObject({ model: 'lfm3-vl:latest', stream: true })
  })
})
