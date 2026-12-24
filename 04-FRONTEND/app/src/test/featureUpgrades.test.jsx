import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MusicPlayer from '../Components/MusicPlayer.jsx'
import ForestPage from '../Pages/ForestPage.jsx'
import GoalsPage from '../Pages/GoalsPage.jsx'
import { ToastProvider } from '../Components/ui/Toast.jsx'
import { useMusicStore } from '../State/musicStore.js'
import { useForestStore } from '../State/forestStore.js'
import { useGoalStore } from '../State/goalStore.js'
import { useShopStore } from '../State/shopStore.js'

vi.mock('../Components/TreeArt.jsx', () => ({
  default: ({ species }) => <span data-testid={`tree-${species}`} />,
}))

vi.mock('../Components/Forest3D.jsx', () => ({
  default: ({ trees }) => <div data-testid="forest-3d">{trees.length} trees rendered</div>,
}))

describe('MusicPlayer built-in soundscapes', () => {
  beforeEach(() => {
    useMusicStore.setState({ selectedId: 'focus-noise', volume: 0.45 })
  })

  it('exposes warm brown noise, soft rainfall, canopy drone, and silence', () => {
    render(<MusicPlayer />)
    expect(screen.getByText('Warm brown noise')).toBeTruthy()
    expect(screen.getByText('Soft rainfall')).toBeTruthy()
    expect(screen.getByText('Canopy harmonic drone')).toBeTruthy()
    expect(screen.getByText('Silence')).toBeTruthy()

    fireEvent.click(screen.getByText('Soft rainfall').closest('button'))
    expect(useMusicStore.getState().selectedId).toBe('soft-rain')
  })
})

describe('ForestPage explorer filters and grid view', () => {
  beforeEach(() => {
    useShopStore.setState({ xp: 240 })
    useForestStore.setState({
      wither: 0,
      trees: [
        { id: 't1', speciesId: 'oak', stage: 'mature', focusMinutes: 45, alive: true, plantedAt: '2026-04-01T10:00:00.000Z' },
        { id: 't2', speciesId: 'neem', stage: 'seedling', focusMinutes: 10, alive: false, plantedAt: '2026-04-02T10:00:00.000Z' },
      ],
    })
  })

  it('switches to Field Grid and filters between living and withered trees', async () => {
    await act(async () => {
      render(
        <MemoryRouter>
          <ForestPage />
        </MemoryRouter>,
      )
    })

    fireEvent.click(screen.getByRole('button', { name: 'Field Grid' }))
    const grid = screen.getByLabelText('Forest grid')
    expect(within(grid).getByText('English Oak')).toBeTruthy()
    expect(within(grid).getByText('Neem')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Withered (1)' }))
    expect(within(grid).queryByText('English Oak')).toBeNull()
    expect(within(grid).getByText('Neem')).toBeTruthy()
  })
})

describe('GoalsPage filtering and roadmap progress', () => {
  beforeEach(() => {
    useGoalStore.setState({
      loading: false,
      error: null,
      total: 2,
      fetchGoals: vi.fn(async () => {}),
      goals: [
        {
          id: 'g1',
          title: 'Finish Systems Exam',
          description: 'Cover OS and networking',
          category: 'University',
          status: 'active',
          priority: 3,
          node_count: 4,
          completed_node_count: 2,
        },
        {
          id: 'g2',
          title: 'Read 12 Essays',
          description: 'Morning reading habit',
          category: 'Reading',
          status: 'active',
          priority: 1,
          node_count: 0,
          completed_node_count: 0,
        },
      ],
    })
  })

  it('shows roadmap step progress and filters by search & priority', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <GoalsPage />
        </ToastProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText('2/4 steps · 50%')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Search goals'), { target: { value: 'Systems' } })
    expect(screen.getByText('Finish Systems Exam')).toBeTruthy()
    expect(screen.queryByText('Read 12 Essays')).toBeNull()

    fireEvent.change(screen.getByLabelText('Search goals'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Filter by priority'), { target: { value: '1' } })
    expect(screen.queryByText('Finish Systems Exam')).toBeNull()
    expect(screen.getByText('Read 12 Essays')).toBeTruthy()
  })
})
