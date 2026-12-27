import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { messages, type SupportedLocale } from '@eleven/localization'

const SOURCES = ['src', '../../packages/simulation-engine/src']

function lookup(locale: SupportedLocale, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      messages[locale],
    )
}

function sourceFiles(source: string): Array<{ file: string; content: string }> {
  return readdirSync(source, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(vue|ts)$/.test(file) && !file.endsWith('.test.ts'))
    .map((file) => ({ file, content: readFileSync(join(source, file), 'utf8') }))
}

function usedKeys(): Array<{ key: string; file: string }> {
  return SOURCES.flatMap(sourceFiles).flatMap(({ file, content }) =>
    [...content.matchAll(/\b(?:t|localized)\(\s*'([\w.-]+)'/g)].map(([, key]) => ({
      key: key!,
      file,
    })),
  )
}

// A missing key shows up on screen as the raw key
describe('translations', () => {
  it.each(Object.keys(messages) as SupportedLocale[])('has every used key in %s', (locale) => {
    const missing = usedKeys()
      .filter(({ key }) => typeof lookup(locale, key) !== 'string')
      .map(({ key, file }) => `${key} (${file})`)
    expect(missing).toEqual([])
  })

  it('finds the keys of texts saved by the engine', () => {
    expect(usedKeys().map(({ key }) => key)).toContain('news.seasonEnd.title')
  })

  it('saves no ready-made text in the career', () => {
    const savedText = /^\s*(?:title|subtitle|body|responseMessage|responseReason): ['"`]/m
    const offenders = ['src/stores', '../../packages/simulation-engine/src']
      .flatMap(sourceFiles)
      .filter(({ content }) => savedText.test(content))
      .map(({ file }) => file)
    expect(offenders).toEqual([])
  })
})
