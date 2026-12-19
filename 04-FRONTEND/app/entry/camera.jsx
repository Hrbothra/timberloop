/**
 * Test-only harness: mounts the real PresenceCam with no app shell, so the
 * camera smoke test exercises the production hook and MediaPipe pipeline
 * without needing a signed-in session or the API server.
 */
import { createRoot } from 'react-dom/client'
import PresenceCam from '../src/Components/PresenceCam.jsx'
import { useSessionStore, SESSION_STATUS } from '../src/State/sessionStore.js'

// PresenceCam only reports integrity events while a session is RUNNING; the
// tracker itself runs regardless. Marking the store RUNNING also exercises the
// no-face warning path.
useSessionStore.setState({ status: SESSION_STATUS.RUNNING, serverSessionId: null })

createRoot(document.getElementById('root')).render(
  <div style={{ maxWidth: 420, padding: 16 }}>
    <PresenceCam />
  </div>
)
