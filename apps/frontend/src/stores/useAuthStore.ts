import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

interface AuthUser {
  id: string
  name: string
  email: string
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const token = ref<string | null>(localStorage.getItem('eleven:token'))
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => token.value !== null && user.value !== null)

  function hydrate(): void {
    const stored = localStorage.getItem('eleven:token')
    const storedUser = localStorage.getItem('eleven:user')
    if (stored) token.value = stored
    if (storedUser) {
      try {
        user.value = JSON.parse(storedUser) as AuthUser
      } catch {
        user.value = null
      }
    }
  }

  async function login(payload: { email: string; password: string }): Promise<void> {
    loading.value = true
    error.value = null
    try {
      // STUB: accept any credentials, create fake user
      await new Promise((r) => setTimeout(r, 200))
      const fake: AuthUser = { id: '1', name: payload.email.split('@')[0] ?? 'User', email: payload.email }
      const fakeToken = 'stub-token-' + Date.now()
      user.value = fake
      token.value = fakeToken
      localStorage.setItem('eleven:token', fakeToken)
      localStorage.setItem('eleven:user', JSON.stringify(fake))
    } catch (e) {
      error.value = (e as Error).message
      throw e
    } finally {
      loading.value = false
    }
  }

  async function register(payload: { name: string; email: string; password: string }): Promise<void> {
    loading.value = true
    error.value = null
    try {
      await new Promise((r) => setTimeout(r, 200))
      const fake: AuthUser = { id: '1', name: payload.name, email: payload.email }
      const fakeToken = 'stub-token-' + Date.now()
      user.value = fake
      token.value = fakeToken
      localStorage.setItem('eleven:token', fakeToken)
      localStorage.setItem('eleven:user', JSON.stringify(fake))
    } catch (e) {
      error.value = (e as Error).message
      throw e
    } finally {
      loading.value = false
    }
  }

  function logout(): void {
    user.value = null
    token.value = null
    localStorage.removeItem('eleven:token')
    localStorage.removeItem('eleven:user')
  }

  return { user, token, loading, error, isAuthenticated, hydrate, login, register, logout }
})
