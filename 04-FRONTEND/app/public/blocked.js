/*
 * Blocked-page reason text. External file so the production CSP can keep
 * script-src 'self' (no inline scripts).
 */
(function () {
  var params = new URLSearchParams(location.search)
  var host = params.get('host')
  var mode = params.get('mode')
  var hostEl = document.getElementById('host')
  if (host) {
    hostEl.textContent = host
    hostEl.hidden = false
  }
  document.getElementById('reason').textContent =
    mode === 'allow'
      ? 'Only the websites on your allowed list are reachable during a focus session.'
      : 'This website is on your blocked list for focus sessions.'
})()
