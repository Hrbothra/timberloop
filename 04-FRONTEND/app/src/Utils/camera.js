/**
 * CAMERA — explicit frame-capture helper for opt-in workflows.
 *
 * The session PresenceCam deliberately does not use this helper: it is a
 * local preview only and does not capture or transmit frames. Any future
 * caller must obtain clear user consent before invoking frame capture.
 */

/**
 * Capture the current frame of a <video> element as a downscaled base64 JPEG,
 * with the leading "data:image/jpeg;base64," prefix stripped so the value is
 * ready for the request body.
 * @param {HTMLVideoElement} videoEl
 * @param {{ width?: number, height?: number, quality?: number }} [options]
 * @returns {string} base64 JPEG payload (no data: prefix)
 */
export function captureFrame(videoEl, { width = 320, height = 240, quality = 0.7 } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality).split(',')[1]
}
