(() => {
  if (window.top !== window || location.protocol === 'chrome-extension:') return

  const RULE_KEY = 'ff-site-block-v2'
  const SESSION_KEY = 'ff-session-prefs'
  const isAppState = () => {
    try {
      const rulesRaw = localStorage.getItem(RULE_KEY)
      if (!rulesRaw) return null
      const rules = JSON.parse(rulesRaw).state || {}
      const session = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}').state || {}
      const focusActive = ['running', 'paused'].includes(session.status)
      return {
        enabled: Boolean(rules.enabled),
        mode: rules.mode === 'allow' ? 'allow' : 'block',
        onlyDuringSessions: rules.onlyDuringSessions !== false,
        blockedSites: Array.isArray(rules.blockedSites) ? rules.blockedSites : [],
        allowedSites: Array.isArray(rules.allowedSites) ? rules.allowedSites : [],
        focusActive,
        updatedAt: Date.now(),
      }
    } catch {
      return null
    }
  }

  const normalize = (host) => String(host || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '')
  const matches = (host, rule) => {
    const h = normalize(host)
    const r = normalize(rule)
    return Boolean(h && r && (h === r || h.endsWith(`.${r}`)))
  }

  const enforce = (config) => {
    if (!config?.enabled) return
    if (config.onlyDuringSessions && !config.focusActive) return
    const list = config.mode === 'allow' ? config.allowedSites : config.blockedSites
    const listed = list.some((rule) => matches(location.hostname, rule))
    const blocked = config.mode === 'allow' ? !listed : listed
    if (!blocked) return
    const target = new URL('blocked.html', chrome.runtime.getURL('/'))
    target.searchParams.set('site', location.hostname)
    target.searchParams.set('mode', config.mode)
    target.searchParams.set('return', location.href)
    location.replace(target.href)
  }

  // The app tab is the trusted source for its persisted rules and live session.
  // Poll so an extension tab follows changes without requiring a reload.
  const publishAppState = () => {
    const config = isAppState()
    if (config) chrome.storage.local.set({ timberloopGuard: config })
    return config
  }
  const current = publishAppState()
  if (current) {
    setInterval(publishAppState, 1000)
    return
  }

  chrome.storage.local.get('timberloopGuard', ({ timberloopGuard }) => enforce(timberloopGuard))
})()
