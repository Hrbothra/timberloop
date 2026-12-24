import { create } from 'zustand'
import { api } from './api.js'

/**
 * CHAT — the AI Coach conversation state.
 *
 * Conversations and messages are owned by the backend (SQLite) and fetched via
 * the API client. This store only caches what is displayed. If the backend is
 * unreachable, the store carries a clear `backendAvailable: false` flag so the
 * chatbot UI shows an honest "AI coach offline" state rather than pretending
 * to answer.
 *
 * Replies stream token by token over Server-Sent Events. The final assistant
 * message persisted by the backend replaces the streamed placeholder.
 */

const initial = {
  conversations: [],       // list of { id, title, createdAt }
  activeConversationId: null,
  messages: [],            // messages for the active conversation
  backendAvailable: null,  // null = unknown, true/false once probed
  contextGoals: [],        // active goals + next step the coach can see
  loading: false,
  sending: false,
  error: null,
}

export const useChatStore = create((set, get) => ({
  ...initial,

  probeBackend: async () => {
    const r = await api.health()
    set({ backendAvailable: r.ok })
    return r.ok
  },

  loadConversations: async () => {
    set({ loading: true, error: null })
    const r = await api.conversations()
    if (!r.ok) {
      set({ loading: false, backendAvailable: false, error: r.message })
      return false
    }
    set({ conversations: r.data.conversations || [], loading: false, backendAvailable: true })
    return true
  },

  loadContext: async () => {
    const r = await api.coachContext()
    if (!r.ok) return false
    set({ contextGoals: r.data?.goals || [] })
    return true
  },

  newConversation: async () => {
    const r = await api.newConversation()
    if (!r.ok) { set({ error: r.message }); return null }
    const conv = r.data.conversation
    set((s) => ({
      conversations: [conv, ...s.conversations],
      activeConversationId: conv.id,
      messages: [],
      error: null,
    }))
    return conv
  },

  openConversation: async (id) => {
    set({ activeConversationId: id, loading: true, error: null })
    const r = await api.conversation(id)
    if (!r.ok) { set({ loading: false, error: r.message }); return false }
    set({ messages: r.data.messages || [], loading: false })
    return true
  },

  send: async (content) => {
    const { activeConversationId, messages } = get()
    if (!activeConversationId || !content.trim()) return null
    const userMsg = { id: `local-user-${Date.now()}`, role: 'user', content: content.trim(), createdAt: new Date().toISOString() }
    const placeholder = { id: `streaming-assistant-${Date.now()}`, role: 'assistant', content: '', streaming: true, createdAt: new Date().toISOString() }
    set({ messages: [...messages, userMsg, placeholder], sending: true, error: null })
    try {
      const r = await api.streamMessage(
        { conversationId: activeConversationId, content: content.trim() },
        (event, data) => {
          if (event === 'delta') {
            set((s) => ({
              messages: s.messages.map((m) => (m.id === placeholder.id ? { ...m, content: m.content + (data.text || '') } : m)),
            }))
          } else if (event === 'replace') {
            set((s) => ({
              messages: s.messages.map((m) => (m.id === placeholder.id ? { ...m, content: data.text || '' } : m)),
            }))
          }
        },
      )
      if (!r.ok) throw new Error(r.message || 'Could not send your message. Please try again.')
      const assistant = r.data?.assistantMessage || null
      set((s) => ({
        messages: s.messages.map((m) => (m.id === placeholder.id ? (assistant || { ...m, streaming: false }) : m)),
        sending: false,
        backendAvailable: true,
        error: null,
      }))
      return assistant
    } catch (error) {
      // Keep the conversation available for retry. A single failed message does
      // not mean the health-checked API is offline.
      const remaining = get().messages.filter((m) => m.id !== placeholder.id)
      const lastMessage = remaining[remaining.length - 1]
      set({
        messages: lastMessage === userMsg ? remaining.slice(0, -1) : remaining,
        sending: false,
        error: error?.message || 'Could not send your message. Please try again.',
      })
      throw error
    }
  },

  reset: () => set({ ...initial }),
}))
