import eslint from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'
import parserVue from 'vue-eslint-parser'

export default tseslint.config(
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: parserVue,
      parserOptions: {
        parser: tseslint.parser,
        sourceType: 'module',
      },
    },
    rules: {
      
      'vue/multi-word-component-names': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'no-undef': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-unused-expressions': 'off'
    },
  },
  {
    files: ['packages/simulation-engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['vue', 'pinia']
        }
      ],
      'no-restricted-globals': ['error', 'window', 'document'],
    },
  },
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'apps/backend-api/**',
      '**/coverage/**',
      '**/*.vue.js',
      '**/*.js',
      '**/*.js.map',
      'apps/frontend/vite.config.js',
      'apps/frontend/vitest.config.js',
      'apps/frontend/playwright.config.js'
    ],
  },
)
