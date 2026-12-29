import type { LocationQuery, RouteLocationNormalized } from 'vue-router'

/** They ask for something once, like opening a negotiation, and must not come back. */
const ONE_TIME = ['player', 'messageId', 'scope']

const queries = new Map<string, LocationQuery>()

export const isGameScreen = (path: string) => path === '/game' || path.startsWith('/game/')

/** Keeps the tab and the choices that a screen has in its address. */
export function rememberScreen({ path, query }: RouteLocationNormalized): void {
  queries.set(
    path,
    Object.fromEntries(Object.entries(query).filter(([key]) => !ONE_TIME.includes(key))),
  )
}

/** The address as the manager left the screen, when he comes from another one through a menu. */
export function rememberedQuery(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
): LocationQuery | undefined {
  if (to.path === from.path || Object.keys(to.query).length > 0) return undefined
  const query = queries.get(to.path)
  return query && Object.keys(query).length > 0 ? query : undefined
}

export function forgetScreens(): void {
  queries.clear()
}
