import js from '@eslint/js';
import security from 'eslint-plugin-security';

export default [
  {
    ignores: ['node_modules/**', 'dist/**'],
  },
  js.configs.recommended,
  security.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
    },
    globals: {
      process: 'readonly',
      __filename: 'readonly',
      __dirname: 'readonly',
      module: 'readonly',
      require: 'readonly',
      exports: 'readonly',
      global: 'readonly',
      Buffer: 'readonly',
      NODE_ENV: 'readonly',
      console: 'readonly',
      setTimeout: 'readonly',
      clearTimeout: 'readonly',
      setInterval: 'readonly',
      clearInterval: 'readonly',
    },
    rules: {
      'no-undef': 'error',
    },
  },
];