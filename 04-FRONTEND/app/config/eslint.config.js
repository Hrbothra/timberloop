import js from '@eslint/js'
import security from 'eslint-plugin-security'
import react from 'eslint-plugin-react'

// Minimal browser + universal globals for the React SPA source.
// Inlining these avoids adding the `globals` package as a dependency.
const BROWSER_GLOBALS = {
  window: 'readonly',
  document: 'readonly',
  navigator: 'readonly',
  localStorage: 'readonly',
  sessionStorage: 'readonly',
  history: 'readonly',
  crypto: 'readonly',
  TextEncoder: 'readonly',
  TextDecoder: 'readonly',
  fetch: 'readonly',
  File: 'readonly',
  FileReader: 'readonly',
  location: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  Blob: 'readonly',
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  requestAnimationFrame: 'readonly',
  cancelAnimationFrame: 'readonly',
  matchMedia: 'readonly',
  HTMLElement: 'readonly',
  addEventListener: 'readonly',
  removeEventListener: 'readonly',
  Image: 'readonly',
  Date: 'readonly',
  Math: 'readonly',
  JSON: 'readonly',
  Promise: 'readonly',
  Map: 'readonly',
  Set: 'readonly',
  Object: 'readonly',
  Array: 'readonly',
  String: 'readonly',
  Number: 'readonly',
  Boolean: 'readonly',
  parseInt: 'readonly',
  parseFloat: 'readonly',
  isNaN: 'readonly',
  isFinite: 'readonly',
  StructuredClone: 'readonly',
  BroadcastChannel: 'readonly',
  screen: 'readonly',
  AudioContext: 'readonly',
  WeakMap: 'readonly',
  WeakSet: 'readonly',
  Symbol: 'readonly',
  BigInt: 'readonly',
  Reflect: 'readonly',
  Proxy: 'readonly',
  Error: 'readonly',
  TypeError: 'readonly',
  RangeError: 'readonly',
  Event: 'readonly',
  EventTarget: 'readonly',
  Node: 'readonly',
  Text: 'readonly',
  Comment: 'readonly',
  DocumentFragment: 'readonly',
  CustomEvent: 'readonly',
  FormData: 'readonly',
  AbortController: 'readonly',
  AbortSignal: 'readonly',
  ReadableStream: 'readonly',
  WritableStream: 'readonly',
}

const NODE_GLOBALS = {
  process: 'readonly',
  __filename: 'readonly',
  __dirname: 'readonly',
  module: 'readonly',
  require: 'readonly',
  exports: 'readonly',
  global: 'readonly',
  Buffer: 'readonly',
  NODE_ENV: 'readonly',
}

export default [
  {
    ignores: ['node_modules/**', 'dist/**', 'public/**', 'scripts/**'],
  },
  js.configs.recommended,
  {
    // Connect JSX usages to the variables they reference so `no-unused-vars`
    // does not report components used only in JSX as unused (false positives
    // that made the --max-warnings 0 lint gate fail on healthy files).
    plugins: { react: react },
    rules: {
      'react/jsx-uses-vars': 'warn',
      'react/jsx-uses-react': 'warn',
    },
  },
  {
    plugins: {
      security: security
    },
    rules: {
      // We are turning off the rules that are causing issues with ESLint v9
      'security/detect-child-process': 'off',
      'security/detect-non-literal-fs-filename': 'off',
      // For now, we are not using any other security rules until we verify compatibility.
      // We can add them back one by one if needed.
    }
  },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...BROWSER_GLOBALS,
        ...NODE_GLOBALS,
      },
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    rules: {
      'no-unused-vars': [
        'warn',
        {
          // React 18 auto-JSX-runtime makes the explicit `import React` unused.
          varsIgnorePattern: '^React$',
          argsIgnorePattern: '^_',
        },
      ],
      'no-undef': 'error',
    },
  },
];
