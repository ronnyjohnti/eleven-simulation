import { afterEach, describe, expect, it } from 'vitest'
import type { RouteLocationNormalized } from 'vue-router'
import { forgetScreens, rememberScreen, rememberedQuery } from './screenMemory'

const at = (path: string, query = {}) => ({ path, query }) as RouteLocationNormalized

describe('memory of the screens', () => {
  afterEach(forgetScreens)

  it('opens a screen as it was left, unless the address asks for something', () => {
    rememberScreen(at('/game/transfers', { tab: 'history', player: 'p1' }))
    const from = at('/game/squad')
    expect(rememberedQuery(at('/game/transfers'), from)).toEqual({ tab: 'history' })
    expect(rememberedQuery(at('/game/transfers', { tab: 'incoming' }), from)).toBeUndefined()
    expect(rememberedQuery(at('/game/finances'), from)).toBeUndefined()
    // The menu of the open screen goes back to its first tab
    expect(rememberedQuery(at('/game/transfers'), at('/game/transfers'))).toBeUndefined()
  })
})
