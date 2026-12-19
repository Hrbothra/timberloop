import { useEffect, useState } from 'react'
import { createBrowserActivityMonitor } from '../Services/focusIntegrity.js'

export default function useFocusIntegrity(enabled) {
  const [snapshot, setSnapshot] = useState({
    visibility: 'unknown',
    windowFocus: 'unknown',
    fullscreen: 'unsupported',
  })
  const [events, setEvents] = useState([])

  useEffect(() => {
    if (!enabled) return undefined
    const monitor = createBrowserActivityMonitor()
    setSnapshot(monitor.start((event) => {
      setEvents((previous) => [event, ...previous].slice(0, 5))
      setSnapshot(monitor.getSnapshot())
    }))
    return () => monitor.stop()
  }, [enabled])

  return { snapshot, events }
}
