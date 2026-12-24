import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import SessionPage from '../Pages/SessionPage.jsx'
import { useSessionStore, SESSION_STATUS } from '../State/sessionStore.js'

vi.mock('../Components/Terrarium.jsx', () => ({ default: () => null }))
vi.mock('../Components/TreeArt.jsx', () => ({ default: () => null }))
vi.mock('../Components/PresenceCam.jsx', () => ({ default: () => null }))
vi.mock('../Hooks/useFocusIntegrity.js', () => ({
  default: () => ({ snapshot: {}, events: [] }),
}))

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  useSessionStore.getState().resetSession()
  vi.useRealTimers()
})

describe('active focus session timer', () => {
  it('renders and synchronizes a running session countdown', () => {
    useSessionStore.setState({
      status: SESSION_STATUS.RUNNING,
      durationMinutes: 5,
      secondsRemaining: 125,
      _intervalId: null,
    })

    act(() => {
      render(
        <MemoryRouter>
          <SessionPage />
        </MemoryRouter>,
      )
    })

    expect(screen.getByRole('region', { name: 'Focus session in progress' })).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toContain('02:05')

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByRole('timer').textContent).toContain('02:04')
  })
})
