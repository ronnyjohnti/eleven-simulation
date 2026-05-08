import eslint from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import parserVue from 'vue-eslint-parser'

export default tseslint.config(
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
      'vue/no-raw-text': 'warn',
      'vue/multi-word-component-names': 'off',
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
    ],
  },
)
