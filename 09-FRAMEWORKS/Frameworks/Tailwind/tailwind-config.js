/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class', '[data-mode]'],
  content: [
    './04-FRONTEND/**/*.{js,jsx,ts,tsx}',
    './03-DESIGN/**/*.{html,css}',
    './**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        timberloop: {
          bg: '#0d0d17',
          bgSubtle: '#1a1a2e',
          bgElevated: '#161622',
          text: '#f0f0f5',
          textMuted: '#71717a',
          textInverse: '#0d0d17',
          primary: '#c9c5ff',
          primaryHover: '#b8b4f0',
          primaryActive: '#a7a3e6',
          success: '#3fc7c9',
          warning: '#ffb645',
          error: '#ff5f57',
          border: '#3e3e4e',
          surface: '#1e1e2a',
          surfaceHover: '#2a2a3a',
          forestDark: '#2c3e50',
          forestLight: '#ecf0f1',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['Fira Code', 'monospace'],
      },
    },
  },
  plugins: [
    require('@tailwindcss/line-clamp'),
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
    function ({ addUtilities }) {
      // Custom: focus-visible utilities
      const focusVisible = {
        '.focus-visible': {
          outline: '2px solid currentColor',
          outlineOffset: '2px',
        },
      };
      addUtilities(focusVisible, ['responsive', 'dark']);
    },
  ],
};