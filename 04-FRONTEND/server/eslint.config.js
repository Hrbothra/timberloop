import js from '@eslint/js'
import security from 'eslint-plugin-security'
import globals from 'globals'

/**
 * Flat ESLint config (server).
 *
 * History: eslint-plugin-security 1.7.1 was legacy-only (eslintrc string
 * `plugins: ["security"]`, rules crashed under ESLint 9 with
 * "context.getScope is not a function"). Upgraded to v4.x, which ships a
 * native flat config: `security.configs.recommended` is a single flat config
 * object that registers the plugin itself.
 */
export default [
  {
    ignores: ['node_modules/**', 'dist/**', 'data/**', 'test/**'],
  },
  js.configs.recommended,
  security.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      // Security plugin noise tuned for this codebase:
      // detect-object-injection: we intentionally use dynamic metadata keys
      // on plain objects built from validated JSON.
      'security/detect-object-injection': 'off',
      // detect-non-literal-fs-filename: paths come from trusted constants.
      'security/detect-non-literal-fs-filename': 'off',
      // detect-child-process is legitimate here: the python retriever
      // fallback is a designed feature (execFileSync with fixed args).
      'security/detect-child-process': 'off',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
]
