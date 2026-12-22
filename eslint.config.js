import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', '**/dist', 'coverage', 'playwright-report']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      complexity: ['warn', 12],
      'max-depth': ['warn', 4],
      'max-lines-per-function': ['warn', { max: 80, skipBlankLines: true, skipComments: true }],
      'no-magic-numbers': ['warn', { ignore: [-1, 0, 1, 2, 3, 4, 5, 9, 10, 60, 81, 1000], ignoreArrayIndexes: true }],
    },
  },
  {
    files: [
      'src/constants.ts',
      'packages/sudoku-core/src/constants.ts',
      'packages/sudoku-core/src/domain/logic/TechniqueRegistry.ts',
      '**/*.test.{ts,tsx}',
      'e2e/**/*.ts',
    ],
    rules: {
      'no-magic-numbers': 'off',
    },
  },
  {
    files: ['packages/sudoku-core/src/**/*.ts'],
    languageOptions: {
      globals: { ...globals.es2021 },
    },
    rules: {
      'no-restricted-globals': ['error',
        'document',
        'fetch',
        'indexedDB',
        'localStorage',
        'self',
        'sessionStorage',
        'window',
        'Worker',
      ],
      'no-restricted-imports': ['error', {
        patterns: [
          { group: ['react', 'react/*', 'react-*'], message: 'Core cannot depend on React.' },
          { group: ['dexie', 'zod'], message: 'Core cannot depend on app persistence or schemas.' },
          { group: ['node:*'], message: 'Core must run in browsers and Node without runtime adapters.' },
          { group: ['../../../../src/**', '../../../../../src/**'], message: 'Core cannot import application code.' },
        ],
      }],
    },
  },
])
