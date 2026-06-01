import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@/assets/css/tokens.css'
import '@/assets/main.css'

import App from './App.vue'
import { router } from './router'
import { i18n } from './i18n'
import VueKonva from 'vue-konva'
import { useThemeStore } from './stores/useThemeStore'

const app = createApp(App)

app.use(createPinia())

// Initialize theme
const themeStore = useThemeStore()
themeStore.init()

app.use(router)
app.use(i18n)
app.use(VueKonva)

app.mount('#app')
