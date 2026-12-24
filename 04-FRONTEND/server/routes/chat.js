/**
 * Coach + chat routes. Mounted at /api/coach and /api/chat.
 *
 * The coach pipeline: goal context + knowledge retrieval + history -> remote
 * provider -> local Ollama (normal or streamed) -> built-in coach fallback.
 * Raw knowledge text is never pasted into chat when the model is down.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { queryOne, queryMany, execute } from '../databaseService.js'
import { schemas, validateBody } from '../services/validation.js'
import { invalidPayload, wrap } from '../services/http.js'
import { retrieveKnowledge } from '../retriever.js'
import { buildOllamaMessages, generateOllamaReply, streamOllamaReply } from '../services/ollamaChat.js'
import { buildFallbackCoachReply, groundCoachReply } from '../services/coachFallback.js'
import { buildCoachContext, formatCoachContext } from '../services/coachContext.js'
import { COACH_SYSTEM } from '../services/coachPrompt.js'
import {
  completeChat,
  modelConfigured,
  OMNIROUTE_MODEL,
  OLLAMA_BASE,
  OLLAMA_MODEL,
} from '../services/modelProvider.js'
import { recordAiFallback } from '../services/monitoring.js'

function publicConversation(c) {
  return c
    ? { id: c.id, userId: c.user_id, title: c.title, createdAt: c.created_at, updatedAt: c.updated_at }
    : null
}

function publicMessage(m) {
  return m
    ? {
        id: m.id,
        conversationId: m.conversation_id,
        role: m.role,
        content: m.content,
        model: m.model,
        createdAt: m.created_at,
      }
    : null
}

function validateChatBody(body) {
  if (body?.conversationId !== undefined && body?.conversationId !== null && typeof body.conversationId !== 'string') {
    return { status: 400, body: { error: 'invalid_conversation', message: 'conversationId must be text.' } }
  }
  const convId = String(body?.conversationId || '').trim()
  if (typeof body?.content !== 'string') return { status: 400, body: { error: 'invalid_message', message: 'Message content must be text.' } }
  const content = body.content.trim()
  if (!convId || convId.length > 64) return { status: 400, body: { error: 'missing_conversation', message: 'conversationId is required.' } }
  if (!content) return { status: 400, body: { error: 'empty_message', message: 'Message content is required.' } }
  if (content.length > 4000) return { status: 400, body: { error: 'message_too_long', message: 'Messages must be 4,000 characters or fewer.' } }
  return { convId, content }
}

/**
 * Persist the user turn and build the model message list (goal context,
 * retrieval hits, recent history). Shared by the normal and streaming routes.
 */
async function prepareCoachTurn(req, convId, content) {
  const conv = await queryOne('SELECT * FROM chat_conversations WHERE id = $1 AND user_id = $2', [convId, req.user.id])
  if (!conv) return { notFound: true }

  const now = new Date().toISOString()
  const userMsgId = randomUUID()
  await execute(`
    INSERT INTO chat_messages (id, conversation_id, user_id, role, content, created_at) VALUES ($1, $2, $3, 'user', $4, $5)
  `, [userMsgId, convId, req.user.id, content, now])
  const userMessage = await queryOne('SELECT * FROM chat_messages WHERE id = $1', [userMsgId])
  await execute('UPDATE chat_conversations SET updated_at = $1 WHERE id = $2', [now, convId])

  // Load the user's active goals and next roadmap steps so the coach can give
  // concrete next actions. A context failure must not block the chat reply.
  let coachGoals = []
  try {
    coachGoals = await buildCoachContext(req.user.id)
  } catch (err) {
    console.warn('[chat] coach context unavailable; continuing without goals:', err.message)
  }

  // Retrieval adds optional grounding; the model remains usable when it is
  // unavailable or has no relevant result.
  let hits = []
  try {
    hits = await retrieveKnowledge(content)
  } catch (err) {
    console.warn('[chat] knowledge retrieval failed; continuing without context:', err.message)
  }
  const retrieverActive = hits.length > 0
  const recentHistory = await queryMany(
    `SELECT role, content FROM chat_messages
       WHERE conversation_id = $1 AND id <> $2
       ORDER BY created_at DESC LIMIT 11`,
    [convId, userMsgId],
  )
  const retrievalContext = hits
    .slice(0, 3)
    .map((hit) => [
      `[${hit.category || hit.domain || 'Coaching'} / ${hit.title}]`,
      hit.content,
      hit.evidence_level ? `Evidence: ${hit.evidence_level}` : '',
      hit.cautions ? `Caution: ${hit.cautions}` : '',
      Array.isArray(hit.sources) && hit.sources.length ? `Sources: ${hit.sources.join(', ')}` : '',
    ].filter(Boolean).join('\n'))
    .join('\n\n')
  const messages = buildOllamaMessages({
    systemPrompt: COACH_SYSTEM,
    userContext: formatCoachContext(coachGoals),
    retrievalContext,
    history: recentHistory.reverse(),
    latestUserMessage: content,
  })

  return { userMsgId, userMessage, coachGoals, hits, recentHistory, retrieverActive, messages, now, convId }
}

async function saveAssistantMessage(req, turn, reply, replyModel) {
  const aiMsgId = randomUUID()
  await execute(`
    INSERT INTO chat_messages (id, conversation_id, user_id, role, content, model, created_at)
    VALUES ($1, $2, $3, 'assistant', $4, $5, $6)
  `, [aiMsgId, turn.convId, req.user.id, reply, replyModel, turn.now])
  return publicMessage(await queryOne('SELECT * FROM chat_messages WHERE id = $1', [aiMsgId]))
}

export function coachRoutes(requireAuth) {
  const router = Router()
  // Compact goal + roadmap context the AI coach uses for concrete next steps.
  router.get('/context', requireAuth, wrap(async (req, res) => {
    const goals = await buildCoachContext(req.user.id)
    res.json({ goals })
  }))
  return router
}

export function chatRoutes(requireAuth, rateLimit) {
  const router = Router()

  router.post('/conversation', requireAuth, async (req, res) => {
    const parsed = validateBody(schemas.chatConversation, req.body)
    if (!parsed.ok) return invalidPayload(res, parsed.errors)
    const title = parsed.value.title || 'New conversation'
    const now = new Date().toISOString()
    const convId = randomUUID()
    await execute(`
      INSERT INTO chat_conversations (id, user_id, title, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)
    `, [convId, req.user.id, title || 'New conversation', now, now])
    const conv = await queryOne('SELECT * FROM chat_conversations WHERE id = $1', [convId])
    res.status(201).json({ conversation: publicConversation(conv) })
  })

  router.get('/conversations', requireAuth, async (req, res) => {
    const rows = await queryMany('SELECT * FROM chat_conversations WHERE user_id = $1 ORDER BY updated_at DESC', [req.user.id])
    res.json({ conversations: rows.map(publicConversation) })
  })

  router.get('/conversation/:id', requireAuth, async (req, res) => {
    const conv = await queryOne('SELECT * FROM chat_conversations WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
    if (!conv) return res.status(404).json({ error: 'not_found', message: 'Conversation not found.' })
    const messages = await queryMany('SELECT * FROM chat_messages WHERE conversation_id = $1 ORDER BY created_at ASC', [conv.id])
    res.json({ conversation: publicConversation(conv), messages: messages.map(publicMessage) })
  })

  router.post('/message', requireAuth, rateLimit('chat'), wrap(async (req, res) => {
    const valid = validateChatBody(req.body)
    if (valid.status) return res.status(valid.status).json(valid.body)
    const turn = await prepareCoachTurn(req, valid.convId, valid.content)
    if (turn.notFound) return res.status(404).json({ error: 'not_found', message: 'Conversation not found.' })

    let reply = null
    let replyModel = null
    if (modelConfigured) {
      reply = await completeChat(turn.messages)
      if (reply) replyModel = OMNIROUTE_MODEL
    }
    if (!reply) {
      try {
        reply = await generateOllamaReply({
          baseUrl: OLLAMA_BASE,
          model: OLLAMA_MODEL,
          messages: turn.messages,
        })
        replyModel = OLLAMA_MODEL
      } catch (err) {
        console.error('[ollama] generation failed (is Ollama running?):', err.message)
      }
    }
    if (!reply) {
      // No model is reachable. Answer with the built-in coach (goal context
      // first) instead of pasting raw knowledge-base entries into the chat.
      reply = buildFallbackCoachReply({ message: valid.content, history: turn.recentHistory, goals: turn.coachGoals })
      replyModel = 'local-coach-fallback'
      recordAiFallback()
    }

    // Guard: ensure next-step answers name the real goal and roadmap step.
    const grounded = groundCoachReply({ reply, message: valid.content, goals: turn.coachGoals })
    if (grounded !== reply) {
      reply = grounded
      replyModel = 'local-coach-fallback'
    }

    const assistantMessage = await saveAssistantMessage(req, turn, reply, replyModel)
    res.status(201).json({
      userMessage: publicMessage(turn.userMessage),
      assistantMessage,
      retrieverActive: turn.retrieverActive,
      sources: turn.retrieverActive ? turn.hits : [],
    })
  }))

  // Streaming replies over Server-Sent Events: delta, replace, done.
  router.post('/message/stream', requireAuth, rateLimit('chat'), async (req, res) => {
    const valid = validateChatBody(req.body)
    if (valid.status) return res.status(valid.status).json(valid.body)
    const turn = await prepareCoachTurn(req, valid.convId, valid.content)
    if (turn.notFound) return res.status(404).json({ error: 'not_found', message: 'Conversation not found.' })

    res.status(200)
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders?.()

    const send = (event, data) => {
      if (res.writableEnded || res.destroyed) return
      try {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
      } catch {
        // The client closed the stream; the reply is still saved below.
      }
    }

    try {
      let reply = ''
      let replyModel = null

      if (modelConfigured) {
        const remote = await completeChat(turn.messages)
        if (remote) {
          reply = remote
          replyModel = OMNIROUTE_MODEL
          send('delta', { text: reply })
        }
      }

      if (!reply) {
        try {
          for await (const chunk of streamOllamaReply({
            baseUrl: OLLAMA_BASE,
            model: OLLAMA_MODEL,
            messages: turn.messages,
          })) {
            reply += chunk
            replyModel = OLLAMA_MODEL
            send('delta', { text: chunk })
          }
        } catch (err) {
          console.error('[ollama] streaming failed (is Ollama running?):', err.message)
          if (!reply) reply = ''
        }
      }

      if (!reply) {
        reply = buildFallbackCoachReply({ message: valid.content, history: turn.recentHistory, goals: turn.coachGoals })
        replyModel = 'local-coach-fallback'
        recordAiFallback()
        send('delta', { text: reply })
      }

      const grounded = groundCoachReply({ reply, message: valid.content, goals: turn.coachGoals })
      if (grounded !== reply) {
        reply = grounded
        replyModel = 'local-coach-fallback'
        send('replace', { text: reply })
      }

      const assistantMessage = await saveAssistantMessage(req, turn, reply, replyModel)
      send('done', {
        userMessage: publicMessage(turn.userMessage),
        assistantMessage,
        retrieverActive: turn.retrieverActive,
        sources: turn.retrieverActive ? turn.hits : [],
      })
    } catch (err) {
      console.error('[chat/stream] failed:', err?.message || err)
      send('error', { message: 'The reply could not be completed.' })
    } finally {
      if (!res.writableEnded) res.end()
    }
  })

  return router
}
