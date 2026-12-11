import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'packages']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
    },
  },
  // PLAYWRIGHT TESTS AND CONFIG RUN IN NODE; THEIR `use` IS PLAYWRIGHT'S FIXTURE CALLBACK, NOT A
  // REACT HOOK, AND CODE PASSED TO serviceWorker.evaluate() RUNS IN THE EXTENSION (chrome.*)
  {
    files: ['e2e/**/*.{js,mjs}', 'playwright.config.js', 'vitest.config.js'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser, chrome: 'readonly' },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'off',
    },
  },
  // BUILD CONFIG AND SCRIPTS RUN IN NODE
  {
    files: ['vite.config.js', 'scripts/**/*.{js,mjs}'],
    languageOptions: {
      globals: globals.node,
    },
  },
])
