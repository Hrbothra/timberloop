/**
 * modelProvider.js — the single seam for remote model calls.
 *
 * Provider boundary: NEMOTRON_* vars take precedence; OMNIROUTE_* remains a
 * supported alias so existing deployments keep working. Local Ollama is the
 * second provider (services/ollamaChat.js); the built-in coach is the last.
 */

export const PROVIDER_NAME = 'nemotron' // informational only; any OpenAI-compatible server works
export const OMNIROUTE_KEY = process.env.NEMOTRON_API_KEY || process.env.OMNIROUTE_API_KEY || ''
export const OMNIROUTE_BASE = (process.env.NEMOTRON_BASE_URL || process.env.OMNIROUTE_BASE_URL || '').replace(/\/+$/, '')
export const OMNIROUTE_MODEL = process.env.NEMOTRON_MODEL || process.env.OMNIROUTE_MODEL || 'auto'
export const modelConfigured = Boolean(OMNIROUTE_KEY && OMNIROUTE_BASE)

// Ollama local model configuration
export const OLLAMA_BASE = process.env.OLLAMA_BASE_URL || 'http://localhost:11434'
export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'lfm3-vl:latest'

/**
 * Call the OpenAI-compatible chat-completions endpoint with a built message
 * list. Returns the assistant text, or null on any failure (so callers fall
 * back to the local retriever honestly).
 */
export async function completeChat(messages) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  try {
    const res = await fetch(`${OMNIROUTE_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OMNIROUTE_KEY}`,
      },
      body: JSON.stringify({
        model: OMNIROUTE_MODEL,
        messages,
        temperature: 0.7,
        max_tokens: 500,
        stream: false,
      }),
      signal: controller.signal,
    })
    if (!res.ok) {
      console.error(`[chat] model HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`)
      return null
    }
    const data = await res.json()
    const text = data?.choices?.[0]?.message?.content
    return typeof text === 'string' && text.trim() ? text.trim() : null
  } catch (err) {
    console.error('[chat] model request failed:', err?.message || err)
    return null
  } finally {
    clearTimeout(timer)
  }
}
