/**
 * CAMERA — shared webcam frame helpers.
 *
 * The two presence surfaces (WebcamPage and the session page's PresenceCam)
 * both sample the live <video> into a downscaled base64 JPEG before sending
 * it to POST /api/webcam/verify. This module is that one shared capture step.
 * The feed itself always stays local — only a tiny still is ever sent.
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
