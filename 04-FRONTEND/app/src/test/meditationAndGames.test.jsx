import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MeditationPage from '../Pages/MeditationPage.jsx'
import MindGamesPage from '../Pages/MindGamesPage.jsx'
import { BUILTIN_TRACKS } from '../State/musicStore.js'

describe('Meditation Space & Audio presets', () => {
  it('exposes expanded offline ambient and binaural sound presets', () => {
    const ids = BUILTIN_TRACKS.map((t) => t.id)
    expect(ids).toContain('focus-noise')
    expect(ids).toContain('soft-rain')
    expect(ids).toContain('forest-wind')
    expect(ids).toContain('fireplace')
    expect(ids).toContain('binaural-alpha')
    expect(ids).toContain('binaural-theta')
  })

  it('renders breathing patterns and switches rhythm cleanly', () => {
    render(
      <MemoryRouter>
        <MeditationPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: /meditation space/i })).toBeInTheDocument()
    const relaxBtn = screen.getByRole('button', { name: /4-7-8 relax/i })
    fireEvent.click(relaxBtn)
    expect(relaxBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/quiet study anxiety/i)).toBeInTheDocument()
  })
})

describe('Mind Games page', () => {
  it('renders all three cognitive warm-up games via tabs', () => {
    render(
      <MemoryRouter>
        <MindGamesPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: /mind games/i })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: /memory grid board/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /stroop reflex/i }))
    expect(screen.getByRole('button', { name: /start 12-round sprint/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /digit span/i }))
    expect(screen.getByRole('button', { name: /start sequence/i })).toBeInTheDocument()
  })
})
