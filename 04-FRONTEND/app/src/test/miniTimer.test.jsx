import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MiniTimerHud from '../Components/session/MiniTimerHud.jsx'
import MiniSessionPage from '../Pages/MiniSessionPage.jsx'
import SessionPage from '../Pages/SessionPage.jsx'
import { ToastProvider } from '../Components/ui/Toast.jsx'
import { useSessionStore, SESSION_STATUS } from '../State/sessionStore.js'

vi.mock('../Components/Terrarium.jsx', () => ({ default: () => <div data-testid="terrarium" /> }))
vi.mock('../Components/TreeArt.jsx', async (importOriginal) => ({
  ...(await importOriginal()),
  default: () => <span data-testid="tree-art" />,
}))
vi.mock('../Components/PresenceCam.jsx', () => ({ default: () => null }))
vi.mock('../Hooks/useFocusIntegrity.js', () => ({
  default: () => ({ snapshot: { visibility: 'visible', windowFocus: 'focused', fullscreen: 'inactive' }, events: [] }),
}))

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  useSessionStore.getState().resetSession()
  vi.useRealTimers()
})

describe('MiniTimerHud & MiniSessionPage', () => {
  it('renders compact HUD controls and triggers Pause/Expand callbacks', () => {
    const onPause = vi.fn()
    const onExpand = vi.fn()
    render(
      <MiniTimerHud
        status={SESSION_STATUS.RUNNING}
        secondsRemaining={615}
        durationMinutes={25}
        sessionSpecies="oak"
        activeTaskText="Read Chapter 4 PDF"
        onPause={onPause}
        onExpand={onExpand}
      />,
    )

    expect(screen.getByText('10:15')).toBeTruthy()
    expect(screen.getByText('Read Chapter 4 PDF')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    expect(onPause).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Expand ↗' }))
    expect(onExpand).toHaveBeenCalledTimes(1)
  })

  it('renders standalone MiniSessionPage for detached popup fallback', () => {
    useSessionStore.setState({
      status: SESSION_STATUS.PAUSED,
      durationMinutes: 25,
      secondsRemaining: 900,
    })

    act(() => {
      render(<MiniSessionPage />)
    })
    expect(screen.getByText('Paused')).toBeTruthy()
    expect(screen.getByText('15:00')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy()
  })

  it('supports Zen toggle and Pop-out mini window button in SessionPage', () => {
    useSessionStore.setState({
      status: SESSION_STATUS.RUNNING,
      durationMinutes: 25,
      secondsRemaining: 1200,
    })

    act(() => {
      render(
        <MemoryRouter>
          <ToastProvider>
            <SessionPage />
          </ToastProvider>
        </MemoryRouter>,
      )
    })

    expect(screen.getByRole('button', { name: /Pop-out mini window/i })).toBeTruthy()
    const zenBtn = screen.getByRole('button', { name: 'Zen view' })
    fireEvent.click(zenBtn)
    expect(screen.getByRole('button', { name: 'Studio view' })).toBeTruthy()
  })
})
