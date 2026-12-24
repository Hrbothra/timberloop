/*
 * Pre-paint theme restore (loaded from /index.html before React boots).
 * React applies the theme in an effect after the first paint, so this file
 * avoids a light flash before dark mode. It reads the same key themeStore
 * persists to (`ff-theme`); every failure path falls back to the OS preference.
 * Kept as an external file so the production CSP can use script-src 'self'.
 */
(function () {
  try {
    var saved = JSON.parse(localStorage.getItem('ff-theme') || '{}');
    var mode = (saved && saved.state && saved.state.themeMode) || 'system';
    if (mode === 'system') {
      mode = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    if (mode !== 'dark' && mode !== 'light') mode = 'light';
    document.documentElement.classList.toggle('dark', mode === 'dark');
    document.documentElement.style.colorScheme = mode;
  } catch (e) {
    /* private mode / disabled storage — light theme is a safe default */
  }
})();
