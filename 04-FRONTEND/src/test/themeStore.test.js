import { describe, it, expect, beforeEach } from 'vitest'
import { useThemeStore, applyTheme, ACCENT_COLORS } from '../../State/themeStore.js'

/** Theme store contract: mode resolution, DOM application, accent validation. */
describe('themeStore', () => {
  beforeEach(() => {
    useThemeStore.setState({ themeMode: 'light', resolvedMode: 'light', accentId: 'green', accentHex: '#2F6C41' })
    document.documentElement.classList.remove('dark')
  })

  it('forcing dark resolves immediately and pins the mode', () => {
    useThemeStore.getState().setThemeMode('dark')
    const s = useThemeStore.getState()
    expect(s.themeMode).toBe('dark')
    expect(s.resolvedMode).toBe('dark')
  })

  it('toggleDarkMode flips the resolved mode and stores an explicit choice', () => {
    useThemeStore.getState().toggleDarkMode()
    expect(useThemeStore.getState().resolvedMode).toBe('dark')
    expect(useThemeStore.getState().themeMode).toBe('dark')

    useThemeStore.getState().toggleDarkMode()
    expect(useThemeStore.getState().resolvedMode).toBe('light')
    expect(useThemeStore.getState().themeMode).toBe('light')
  })

  it('setThemeMode("system") defers to the OS preference', () => {
    useThemeStore.getState().setThemeMode('system')
    const { resolvedMode, themeMode } = useThemeStore.getState()
    expect(themeMode).toBe('system')
    expect(['light', 'dark']).toContain(resolvedMode)
  })

  it('initTheme re-derives an explicit stored choice on reload', () => {
    useThemeStore.setState({ themeMode: 'dark', resolvedMode: 'light' })
    const cleanup = useThemeStore.getState().initTheme()
    expect(useThemeStore.getState().resolvedMode).toBe('dark')
    if (typeof cleanup === 'function') cleanup()
  })

  it('applyTheme toggles the .dark class and color-scheme on <html>', () => {
    applyTheme('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')

    applyTheme('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')
  })

  it('rejects malformed accent hex and accepts the preset swatches', () => {
    expect(useThemeStore.getState().setAccentColor('not-a-color')).toBe(false)
    expect(useThemeStore.getState().setAccentColor('#ab')).toBe(false)
    expect(useThemeStore.getState().accentHex).toBe('#2F6C41')

    expect(useThemeStore.getState().setAccentColor('#123abc')).toBe(true)
    expect(useThemeStore.getState().accentHex).toBe('#123abc')
    expect(useThemeStore.getState().accentId).toBeNull()
  })

  it('every preset accent applies its hex through setAccentById', () => {
    for (const preset of ACCENT_COLORS) {
      useThemeStore.getState().setAccentById(preset.id)
      expect(useThemeStore.getState().accentHex).toBe(preset.hex)
      expect(useThemeStore.getState().accentId).toBe(preset.id)
    }
    // Unknown ids are ignored rather than clearing the current accent.
    useThemeStore.getState().setAccentById('does-not-exist')
    expect(useThemeStore.getState().accentId).toBe(ACCENT_COLORS[ACCENT_COLORS.length - 1].id)
  })
})
