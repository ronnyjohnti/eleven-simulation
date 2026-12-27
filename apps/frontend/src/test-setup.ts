import { vi } from 'vitest'

// Tests never go online: careers use the exchange rates that come with the game
vi.stubGlobal('fetch', () => Promise.reject(new Error('No network in tests')))
