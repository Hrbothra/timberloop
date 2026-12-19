import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import useCamera from '../Hooks/useCamera.js'

function createStream() {
  const track = {
    stop: vi.fn(),
    addEventListener: vi.fn(),
  }
  return {
    active: true,
    getTracks: () => [track],
    getVideoTracks: () => [track],
    track,
  }
}

function CameraHarness() {
  const camera = useCamera()
  return (
    <div>
      <video ref={camera.videoRef} />
      <button onClick={camera.start}>Start</button>
      <span>{camera.permission || 'idle'}</span>
    </div>
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete navigator.mediaDevices
})

describe('useCamera lifecycle', () => {
  it('shares one in-flight permission request across repeated starts', async () => {
    let resolveRequest
    const stream = createStream()
    const getUserMedia = vi.fn(() => new Promise((resolve) => { resolveRequest = resolve }))
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
    vi.spyOn(globalThis.HTMLMediaElement.prototype, 'play').mockResolvedValue()
    render(<CameraHarness />)

    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(getUserMedia).toHaveBeenCalledTimes(1)

    resolveRequest(stream)
    await waitFor(() => expect(screen.getByText('granted')).toBeInTheDocument())
  })

  it('stops a camera stream that resolves after the preview unmounts', async () => {
    let resolveRequest
    const stream = createStream()
    const getUserMedia = vi.fn(() => new Promise((resolve) => { resolveRequest = resolve }))
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
    const view = render(<CameraHarness />)

    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    view.unmount()
    resolveRequest(stream)

    await waitFor(() => expect(stream.track.stop).toHaveBeenCalledTimes(1))
  })
})
