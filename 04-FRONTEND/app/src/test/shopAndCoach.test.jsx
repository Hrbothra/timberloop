import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ShopPage from '../Pages/ShopPage.jsx'
import ChatbotPage from '../Pages/ChatbotPage.jsx'
import { ToastProvider } from '../Components/ui/Toast.jsx'
import { useAppStore } from '../State/useAppStore.js'
import { useShopStore } from '../State/shopStore.js'
import { useChatStore } from '../State/chatStore.js'

vi.mock('../Components/TreeArt.jsx', () => ({
  default: ({ species }) => <span data-testid={`tree-${species}`} />,
}))

describe('ShopPage filtering', () => {
  beforeEach(() => {
    useAppStore.setState({ shopFilter: 'all' })
    useShopStore.setState({ ownedSpecies: ['oak'], xp: 500, cosmetics: 20 })
  })

  it('filters between Owned and Locked species properly', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ShopPage />
        </ToastProvider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Owned' }))
    expect(screen.getByText('English Oak')).toBeTruthy()
    expect(screen.queryByText('Giant Sequoia')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Locked' }))
    expect(screen.queryByText('English Oak')).toBeNull()
    expect(screen.getByText('Giant Sequoia')).toBeTruthy()
  })
})

describe('ChatbotPage workspace', () => {
  beforeEach(() => {
    useChatStore.setState({
      conversations: [],
      activeConversationId: null,
      messages: [],
      backendAvailable: false,
      loading: false,
      sending: false,
      error: null,
      probeBackend: vi.fn(async () => false),
      loadConversations: vi.fn(async () => false),
    })
  })

  it('renders honest offline state when backend is unavailable', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ChatbotPage />
        </ToastProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText('The coach is resting')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Check connection' })).toBeTruthy()
  })

  it('queues assistant advice into the daily focus task list', () => {
    useChatStore.setState({
      backendAvailable: true,
      activeConversationId: 'conv-1',
      conversations: [{ id: 'conv-1', title: 'Focus sprint' }],
      messages: [
        { id: 'm1', role: 'assistant', content: '- Read 15 pages of notes cleanly\n- Review flashcards' },
      ],
    })
    render(
      <MemoryRouter>
        <ToastProvider>
          <ChatbotPage />
        </ToastProvider>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: '+ Queue as task' }))
    expect(screen.getByText('Read 15 pages of notes cleanly')).toBeTruthy()
  })
})
