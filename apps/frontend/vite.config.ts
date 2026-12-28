import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'path'
import { bundledGraphics } from './vite/bundledGraphics.ts'

export default defineConfig({
  plugins: [vue(), bundledGraphics(resolve(import.meta.dirname, 'public')), tailwindcss()],
  resolve: {
    extensions: ['.ts', '.tsx', '.mts', '.mjs', '.js', '.jsx', '.json'],
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
    },
  },
  build: {
    target: 'es2022',
  },
  optimizeDeps: {
    include: ['vue', 'pinia', 'vue-router', 'vue-i18n', 'dexie'],
  },
})
