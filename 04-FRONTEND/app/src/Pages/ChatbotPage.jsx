/**
 * ChatbotPage – the AI Coach conversation surface.
 *
 * An enterprise-grade chat interface that is honest about its backend:
 *  - When the backend (Express + SQLite + retriever) is reachable, real
 *    conversations flow. Replies come ONLY from the backend; nothing is
 *    simulated client-side.
 *  - When the backend is down, the page shows a clear "AI coach offline"
 *    state with a retry path – it never fakes an assistant reply.
 *
 * Layout: sidebar of conversations + main message thread + composer.
 * Fully responsive: the conversation list collapses to a drawer on mobile.
 */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDate } from '../Utils/time.js'
import { useChatStore } from '../State/chatStore.js'
import { useTaskStore } from '../State/taskStore.js'

const SUGGESTIONS = [
  'Help me plan a 90-minute study block',
  'I keep procrastinating — how do I start?',
  'How can I remember more of what I revise?',
  'Design a sustainable weekly focus routine',
]

function BackendOffline({ probeBackend, loadConversations }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 pt-16">
      <div className="w-full max-w-xl space-y-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-surface text-accent-400 shadow-card">
          {/* Abstract tree symbol */}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 2a9 9 0 0 1 9 9c0 2.8-1.1 5.3-2.8 7.2l-2.2 2.2a3.5 3.5 0 0 1-4.9 0l-2.2-2.2A9.5 9.5 0 0 1 12 11a9.5 9.5 0 0 1 6.7-2.8l2.2-2.2a3.5 3.5 0 0 1 4.9 0l2.2 2.2c1.7 2.2 2.8 4.9 2.8 7.8A9 9 0 0 1 12 21a9 9 0 0 1-9-9z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
            <path d="M12 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill="currentColor"/>
          </svg>
        </div>
        <h2 className="font-display text-3xl font-semibold text-ink">The coach is resting</h2>
        <p className="text-sm leading-relaxed text-muted">
          This coach isn&apos;t connected in the current session yet. Anything you
          have already saved is safe — try again whenever you&apos;re ready.
        </p>
        <div className="flex justify-center gap-4">
          <button
            type="button"
            className="btn btn--primary btn--sm px-6 py-2"
            aria-label="Check connection"
            onClick={async () => {
              const ok = await probeBackend()
              if (ok) await loadConversations()
            }}
          >
            Try again
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm px-6 py-2"
            onClick={async () => {
              await probeBackend()
              await loadConversations()
            }}
          >
            Dismiss
          </button>
        </div>
        <p className="mt-6 text-xs text-faint">
          This is the Timberloop AI Coach, a study-and-focus assistant. It is
          not a therapist or medical service.
        </p>
      </div>
    </div>
  )
}

function MessageBubble({ message, sending, onQueueTask }) {
  const isUser = message.role === 'user'
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-brand-600 text-white'
            : 'border border-line bg-surface text-ink shadow-sm'
        }`}
      >
        {message.content ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : message.streaming ? (
          <span className="inline-block h-3 w-16 animate-pulse rounded bg-current opacity-30" aria-label="Coach is typing" />
        ) : null}
        {!isUser && onQueueTask && message.content && !message.streaming && (
          <button
            type="button"
            className="mt-3 rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink"
            aria-label="+ Queue as task"
            onClick={() => onQueueTask(message.content)}
          >
            + Queue as task
          </button>
        )}
        {sending && !message.streaming && (
          <span className="mt-2 inline-block h-3 w-3 animate-pulse rounded-full bg-current opacity-60" aria-hidden="true" />
        )}
      </div>
    </div>
  )
}

function ConversationItem({ conversation, activeId, onOpen }) {
  const isActive = conversation.id === activeId
  return (
    <button
      type="button"
      onClick={() => onOpen(conversation.id)}
      className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors ${isActive ? 'bg-brand-50 text-brand-700' : 'text-ink hover:bg-surface2'}`}
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-200 text-brand-600 flex-shrink-0">
        {/* Conversation avatar: simple leaf */}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2a8 8 0 0 1 8 8c0 2.2-.8 4.2-2.1 5.8l-1.5 1.8a4 4 0 0 1-5.5 0l-1.5-1.8A8 8 0 0 1 4 10a8 8 0 0 1 8-8z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <span className="block truncate font-medium">{conversation.title || 'Untitled'}</span>
        <span className="block text-xs text-faint">
          {formatDate(conversation.createdAt)}
        </span>
      </div>
      {isActive && (
        <span className="flex-shrink-0 h-3 w-3 rounded-full bg-brand-600" aria-label="Active conversation" />
      )}
    </button>
  )
}

export default function ChatbotPage() {
  const conversations = useChatStore((s) => s.conversations)
  const activeId = useChatStore((s) => s.activeConversationId)
  const messages = useChatStore((s) => s.messages)
  const backendAvailable = useChatStore((s) => s.backendAvailable)
  const loading = useChatStore((s) => s.loading)
  const sending = useChatStore((s) => s.sending)
  const error = useChatStore((s) => s.error)
  const probeBackend = useChatStore((s) => s.probeBackend)
  const loadConversations = useChatStore((s) => s.loadConversations)
  const contextGoals = useChatStore((s) => s.contextGoals) || []
  const loadContext = useChatStore((s) => s.loadContext)
  const newConversation = useChatStore((s) => s.newConversation)
  const openConversation = useChatStore((s) => s.openConversation)
  const send = useChatStore((s) => s.send)
  const addTask = useTaskStore((s) => s.addTask)
  const tasks = useTaskStore((s) => s.tasks)

  const [draft, setDraft] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const bottomRef = useRef(null)
  const [sendError, setSendError] = useState(null)

  useEffect(() => {
    ;(async () => {
      const ok = await probeBackend()
      if (ok) {
        await loadConversations()
        loadContext()
      }
    })()
  }, [])

  useEffect(() => {
    if (typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ block: 'end' })
    }
  }, [messages, sending])

  const sortedConversations = [...conversations].sort(
    (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
  )

  async function handleNew() {
    const conv = await newConversation()
    if (conv) setListOpen(false)
  }

  async function handleOpen(id) {
    const ok = await openConversation(id)
    if (ok) setListOpen(false)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!draft.trim() || sending) return
    setSendError(null)
    if (!activeId) {
      const conv = await newConversation()
      if (!conv) {
        setSendError('Could not start a conversation. Please try again.')
        return
      }
    }
    const text = draft
    setDraft('')
    try {
      await send(text)
    } catch (err) {
      setSendError(err?.message || 'Failed to send message. Try again.')
      setDraft(text)
    }
  }

  async function handleSuggestion(text) {
    if (!activeId) {
      const conv = await newConversation()
      if (!conv) return
    }
    setDraft(text)
  }

  async function handleRetry() {
    setSendError(null)
    if (!draft.trim() || sending) return
    const text = draft
    setDraft('')
    try {
      await send(text)
    } catch (err) {
      setSendError(err?.message || 'Failed to send message. Try again.')
      setDraft(text)
    }
  }

  function queueSuggestion(content) {
    const firstTask = String(content || '').split('\n')
      .map((line) => line.replace(/^\s*[-*•]\s*/, '').trim())
      .find((line) => line.length > 0)
    if (firstTask) addTask(firstTask.slice(0, 160))
  }

  const showOffline = backendAvailable === false

  return (
    <div className="page">
      <header className="mb-8">
        <span className="eyebrow block text-xs font-medium">Coach</span>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-[-0.02em] text-ink">AI Focus Coach</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
          A study-and-focus coach grounded in your conversation. Ask about
          procrastination, memory, revision, focus, or sustainable habits.
        </p>
      </header>

      {contextGoals.length > 0 && (
        <div className="mb-4 rounded-lg2 border border-line bg-surface px-4 py-3" aria-label="Goals the coach can see">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted">Your goals in this chat:</span>
            {contextGoals.slice(0, 3).map((goal) => (
              <Link
                key={goal.id}
                to={`/roadmap/${goal.id}`}
                className="chip chip--muted text-[11px] hover:border-brand-300 hover:text-ink"
                title={goal.nextStep ? `Next step: ${goal.nextStep.title}` : goal.title}
              >
                {goal.title} · {goal.progressPct || 0}%
                {goal.nextStep ? ` · Next: ${goal.nextStep.title}` : ''}
              </Link>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-faint">
            The coach reads these goals and next steps when it answers.
          </p>
        </div>
      )}

      <div className="flex h-[62vh] min-h-[420px] max-h-[720px] overflow-hidden rounded-lg2 border border-line bg-surface shadow-card">
        {/* Sidebar */}
        <aside
          className={`${listOpen ? 'flex' : 'hidden'} sm:flex w-full sm:w-64 flex-shrink-0 flex-col border-r border-line bg-canvas/30`}
          aria-label="Conversation list"
        >
          <div className="border-b border-line p-3">
            <button type="button" className="btn btn--primary btn--sm w-full" onClick={handleNew}>
              New conversation
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto p-2 space-y-1">
            {sortedConversations.length === 0 && (
              <p className="px-3 py-6 text-center text-xs text-faint">
                No conversations yet. Start one to begin chatting with your coach.
              </p>
            )}
            {sortedConversations.map((c) => (
              <ConversationItem
                key={c.id}
                conversation={c}
                activeId={activeId}
                onOpen={handleOpen}
              />
            ))}
          </nav>
        </aside>

        {/* Main thread */}
        {showOffline ? (
          <BackendOffline probeBackend={probeBackend} loadConversations={loadConversations} />
        ) : (
          <section className="flex min-w-0 flex-1 flex-col" aria-label="Chat thread">
            {/* Mobile list toggle */}
            <div className="flex items-center gap-2 border-b border-line px-3 py-2 sm:hidden">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold text-muted hover:bg-surface2"
                onClick={() => setListOpen((v) => !v)}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                Conversations
              </button>
              <span className="ml-auto text-xs text-faint">
                {activeId ? 'Active' : 'Start a chat'}
              </span>
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {loading ? (
                <>
                  <div className="flex items-center gap-3 text-sm text-faint">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand-500/30 border-t-brand-600" />
                    <span>Thinking…</span>
                  </div>
                  {/* Placeholder messages for skeleton */}
                  <div className="mt-6 space-y-4">
                    <div className="h-4 w-32 rounded bg-surface2 animate-shimmer" />
                    <div className="h-4 w-48 rounded bg-surface2 animate-shimmer" />
                    <div className="h-4 w-40 rounded bg-surface2 animate-shimmer" />
                  </div>
                </>
              ) : messages.length === 0 ? (
                <div className="flex min-h-full flex-col items-center justify-center py-2 text-center">
                  <div className="space-y-4">
                    <p className="text-sm font-medium text-ink">Start a new conversation</p>
                    <p className="text-xs text-muted">
                      Ask about focus, revision, memory, or study habits.
                    </p>
                    <div className="mt-5 flex max-w-md flex-wrap justify-center gap-2">
                      {SUGGESTIONS.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => handleSuggestion(suggestion)}
                          className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-brand-300 hover:text-ink"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((m, i) => (
                  <MessageBubble
                    key={i}
                    message={m}
                    sending={sending && i === messages.length - 1}
                    onQueueTask={queueSuggestion}
                  />
                ))
              )}
              {error && (
                <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-xs text-danger">
                  {error}
                </p>
              )}
              {sendError && (
                <div className="flex items-center gap-3 mt-2 rounded-md bg-danger/10 px-3 py-2 text-xs text-danger">
                  <span>{sendError}</span>
                  <button
                    type="button"
                    onClick={handleRetry}
                    disabled={sending}
                    className="btn btn--primary btn--sm"
                    aria-label="Retry sending message"
                  >
                    Retry
                  </button>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {tasks.length > 0 && (
              <ul aria-label="Queued focus tasks" className="max-h-24 space-y-1 overflow-y-auto border-t border-line px-4 py-2 text-xs text-muted">
                {tasks.map((task) => <li key={task.id}>{task.text}</li>)}
              </ul>
            )}

            {/* Composer */}
            <form onSubmit={handleSubmit} className="border-t border-line p-4">
              <div className="flex items-end gap-3">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSubmit(e)
                    }
                  }}
                  placeholder="Ask your coach…"
                  rows={1}
                  aria-label="Message your coach"
                  className="min-h-[48px] flex-1 resize-none rounded-lg border border-control-border bg-surface px-4 py-3 text-sm text-ink placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className="btn btn--primary flex-shrink-0 px-5 py-2"
                  aria-label="Send message"
                >
                  {sending ? (
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M3 12l18-9-6 9 6 9-18-9z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              </div>
              <p className="mt-3 text-[12px] text-faint">
                Replies come from the Timberloop AI Coach. It is not a medical or emergency service.
              </p>
            </form>
          </section>
        )}
      </div>
    </div>
  )
}

