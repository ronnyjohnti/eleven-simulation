import type Dexie from 'dexie'
import { isProxy, toRaw } from 'vue'

/**
 * Returns the value without any Vue proxy inside. IndexedDB cannot store proxies: it throws a
 * DataCloneError. Values that hold no proxy are returned as they are, without copying.
 */
export function unwrapReactive<T>(value: T): T {
  if (typeof value !== 'object' || value === null) return value
  const raw = isProxy(value) ? toRaw(value) : value

  if (Array.isArray(raw)) {
    const items = raw.map(unwrapReactive)
    return items.some((item, index) => item !== raw[index]) ? (items as T) : raw
  }
  if (Object.getPrototypeOf(raw) !== Object.prototype) return raw // Date, Blob...

  const source = raw as Record<string, unknown>
  let copy: Record<string, unknown> | undefined
  for (const [key, item] of Object.entries(source)) {
    const unwrapped = unwrapReactive(item)
    if (unwrapped !== item) (copy ??= { ...source })[key] = unwrapped
  }
  return (copy ?? source) as T
}

/** Lets stores and views write objects that came from reactive state. */
export function acceptReactiveWrites(db: Dexie): void {
  db.use({
    stack: 'dbcore',
    name: 'unwrapReactive',
    create: (core) => ({
      ...core,
      table: (name) => {
        const table = core.table(name)
        return {
          ...table,
          mutate: (request) =>
            table.mutate(
              request.type === 'put' || request.type === 'add'
                ? { ...request, values: unwrapReactive(request.values) }
                : request,
            ),
        }
      },
    }),
  })
}
