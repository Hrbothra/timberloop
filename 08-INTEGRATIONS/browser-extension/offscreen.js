/**
 * Timberloop Focus Monitor — Offscreen Camera Monitor
 * Runs in a hidden offscreen document. Captures camera frames and
 * sends integrity events back to the background service worker.
 * Never visible to the user.
 */

const PORT_NAME = 'offscreen-camera'
let stream = null
let video = null
let port = null
let monitoring = false
let frameInterval = null

async function connect() {
  port = chrome.runtime.connect({ name: PORT_NAME })
  port.onDisconnect.addListener(() => {
    port = null
    stopCamera()
  })
}

async function startCamera() {
  if (monitoring) return
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 320, height: 240, frameRate: 1 },
      audio: false,
    })
    video = document.getElementById('cam')
    video.srcObject = stream
    await video.play()
    monitoring = true
    // Capture a frame every second to detect presence
    frameInterval = setInterval(captureFrame, 1000)
    port.postMessage({ type: 'camera-status', status: 'active', timestamp: Date.now() })
  } catch (err) {
    console.error('[camera] access denied:', err)
    port.postMessage({ type: 'camera-status', status: 'denied', error: err.message, timestamp: Date.now() })
  }
}

async function stopCamera() {
  monitoring = false
  if (frameInterval) clearInterval(frameInterval)
  if (stream) {
    stream.getTracks().forEach((t) => t.stop())
    stream = null
  }
  if (video) video.srcObject = null
  port.postMessage({ type: 'camera-status', status: 'inactive', timestamp: Date.now() })
}

async function captureFrame() {
  if (!video || !monitoring) return
  try {
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 320
    canvas.height = video.videoHeight || 240
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0)
    // Simple presence check: is the canvas non-empty?
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let brightPixels = 0
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
      if (lum > 40) brightPixels++
    }
    const total = (data.length / 4)
    const presence = brightPixels / total

    port.postMessage({
      type: 'camera-frame',
      presence: presence.toFixed(2),
      timestamp: Date.now(),
    })
  } catch (err) {
    console.error('[camera] frame capture error:', err)
  }
}

/* ── Listen for commands from background ─────────────────── */
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'start-camera') startCamera()
  if (msg.type === 'stop-camera') stopCamera()
})

connect()
