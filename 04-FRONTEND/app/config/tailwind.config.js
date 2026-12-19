/** @type {import('tailwindcss').Config} */
export default {
  // Class-based dark mode: `State/themeStore.js` toggles `.dark` on <html>,
  // and CSS/tokens.css flips the same variables those utilities read.
  darkMode: 'class',
  content: [
    '../entry/index.html',
    '../entry/App.jsx',
    '../entry/main.jsx',
    '../entry/camera.html',
    '../entry/camera.jsx',
    '../src/Components/**/*.{js,jsx}',
    '../src/Pages/**/*.{js,jsx}',
    '../src/State/**/*.{js,jsx}',
    '../src/Hooks/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        // ── Timberloop neutrals · theme-aware ──────────────────
        // Channel triplets (`rgb(var(--…-rgb) / <alpha-value>)`) so the same
        // utility works in light and dark mode and still supports opacity
        // modifiers such as `bg-surface/90`. Values live in CSS/tokens.css.
        canvas:   'rgb(var(--c-canvas-rgb) / <alpha-value>)',   // app background
        surface:  'rgb(var(--c-surface-rgb) / <alpha-value>)',  // raised surface
        surface2: 'rgb(var(--c-surface2-rgb) / <alpha-value>)', // inset surface
        ink:      'rgb(var(--c-ink-rgb) / <alpha-value>)',      // primary text
        muted:    'rgb(var(--c-muted-rgb) / <alpha-value>)',    // secondary text
        faint:    'rgb(var(--c-faint-rgb) / <alpha-value>)',    // tertiary text
        line:     'rgb(var(--c-line-rgb) / <alpha-value>)',     // borders
        line2:    'rgb(var(--c-line2-rgb) / <alpha-value>)',    // softer borders
        'control-border': 'rgb(var(--c-control-border-rgb) / <alpha-value>)', // interactive boundaries

        // Brand evergreen scale (focus / primary)
        brand: {
          50:  '#EFF6EE',
          100: '#DCEDDA',
          200: '#BBDCB4',
          300: '#93C68B',
          400: '#62A767',
          500: '#3E844E',
          600: '#2F6C41',   // primary
          700: '#27573A',
          800: '#1F4530',
          900: '#152E20',
        },

        // Warm accent — rewards, emphasis, key CTAs
        accent: {
          100: '#FBEED9',
          200: '#F5DCB0',
          300: '#E9BE76',
          400: '#DEA24A',
          500: '#D08A3C',   // clay reward
          600: '#B46D2A',
          700: '#8F5220',
        },

        // Deep forest surface for the timer / immersive screens
        deep: {
          950: '#0D2017',
          900: '#122A1E',
          800: '#173526',
          700: '#1E4231',
        },

        // Functional
        success: 'rgb(var(--c-success-rgb) / <alpha-value>)',
        danger:  'rgb(var(--c-danger-rgb) / <alpha-value>)',
        warn:    '#E0A63E',
        info:    '#4A8FC2',
      },
      fontFamily: {
        sans: ['Montserrat', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Iowan Old Style', 'Palatino Linotype', 'Palatino', 'Georgia', 'ui-serif', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      spacing: {
        18: '4.5rem',
        22: '5.5rem',
      },
      borderRadius: {
        sm2: '0.375rem',
        md2: '0.75rem',
        lg2: '1rem',
        xl2: '1.25rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(28,43,34,0.05), 0 2px 8px rgba(28,43,34,0.05)',
        lift: '0 4px 16px rgba(28,43,34,0.09), 0 2px 4px rgba(28,43,34,0.05)',
        pop:  '0 12px 32px rgba(28,43,34,0.14), 0 4px 8px rgba(28,43,34,0.08)',
        glow: '0 0 0 3px rgba(47,108,65,0.18)',
        ring: '0 0 0 1px rgba(47,108,65,0.35)',
      },
      keyframes: {
        grow: {
          '0%': { transform: 'scaleY(0.4)', opacity: '0.4' },
          '100%': { transform: 'scaleY(1)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'pop-in': 'popIn 0.22s ease-out',
        'grow': 'grow 0.6s ease-out',
        'shimmer': 'shimmer 1.4s linear infinite',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.65s cubic-bezier(0.22,1,0.36,1)',
      },
    },
  },
  plugins: [],
}
