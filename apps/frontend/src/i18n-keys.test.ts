import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { messages } from '@eleven/localization'

function lookup(key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      messages['pt-BR'],
    )
}

// A missing key shows up on screen as the raw key
it('has a translation for every key used on screen', () => {
  const missing = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(vue|ts)$/.test(file) && !file.endsWith('.test.ts'))
    .flatMap((file) =>
      [...readFileSync(join('src', file), 'utf8').matchAll(/\bt\(\s*'([\w.-]+)'/g)]
        .map(([, key]) => key!)
        .filter((key) => typeof lookup(key) !== 'string')
        .map((key) => `${key} (${file})`),
    )

  expect(missing).toEqual([])
})
