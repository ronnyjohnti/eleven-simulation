import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    target: 'es2022',
  },
  optimizeDeps: {
    include: ['vue', 'pinia', 'vue-router', 'vue-i18n', 'dexie'],
  },
})
