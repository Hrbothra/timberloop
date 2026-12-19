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
 * No AI response is ever simulated client-side. A reply only ever comes from
 * the backend (which itself only answers when the retriever/model is up).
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
    console.log('probeBackend result:', r)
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
    const userMsg = { role: 'user', content: content.trim(), createdAt: new Date().toISOString() }
    set({ messages: [...messages, userMsg], sending: true, error: null })
    try {
      const r = await api.sendMessage({ conversationId: activeConversationId, content: content.trim() })
      if (!r.ok) throw new Error(r.message || 'Could not send your message. Please try again.')
      // The user message is already shown optimistically; append the assistant
      // reply persisted by the backend.
      if (r.data.assistantMessage) {
        set({ messages: [...get().messages, r.data.assistantMessage], sending: false, backendAvailable: true, error: null })
      } else {
        set({ sending: false, backendAvailable: true, error: null })
      }
      return r.data.assistantMessage || null
    } catch (error) {
      // Keep the conversation available for retry. A single failed message does
      // not mean the health-checked API is offline, and the composer restores
      // the draft when this promise rejects.
      const currentMessages = get().messages
      const lastMessage = currentMessages[currentMessages.length - 1]
      set({
        messages: lastMessage === userMsg ? currentMessages.slice(0, -1) : currentMessages,
        sending: false,
        error: error?.message || 'Could not send your message. Please try again.',
      })
      throw error
    }
  },

  reset: () => set({ ...initial }),
}))
