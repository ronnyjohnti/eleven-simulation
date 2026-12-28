import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElevenPatch, readElevenPatch } from './eleven-patch'
import { collectPatchGraphics, type GraphicSources } from './patch-graphics'

const installed = vi.hoisted(() => new Map<string, Blob>())
// The simulated storage does not keep images
vi.mock('./custom-graphics', () => ({
  getCustomGraphicBlob: (type: string, key: string) =>
    Promise.resolve(installed.get(`${type}:${key}`) ?? null),
}))

const image = (text: string, type = 'image/png') => new Blob([text], { type })
const responses: Record<string, Response> = {}

beforeEach(() => {
  installed.clear()
  vi.stubGlobal('fetch', (url: string) =>
    Promise.resolve(responses[url]?.clone() ?? new Response('<html>', { status: 200 })),
  )
  responses['/clubs/santos.png'] = new Response(image('game santos'))
  responses['/faces/tm_9.jpg'] = new Response(image('game photo', 'image/jpeg'))
  responses['/faces/CREDITS.json'] = new Response('{"tm_9":{"author":"A"},"tm_8":{"author":"B"}}')
})

const sources: GraphicSources = {
  installed: { club: new Set(['bahia', 'flamengo']), face: new Set() },
  bundled: {
    club: new Map([['santos', '/clubs/santos.png']]),
    face: new Map([
      ['tm_9', '/faces/tm_9.jpg'],
      ['tm_8', '/faces/tm_8.jpg'],
    ]),
  },
}

describe('images of an exported patch', () => {
  it('takes the ones of the patch, the installed and the ones of the game, with the credits', async () => {
    installed.set('club:bahia', image('installed bahia'))
    installed.set('club:flamengo', image('installed flamengo'))
    const own = {
      clubLogos: new Map([['flamengo', image('new flamengo', 'image/webp')]]),
      playerFaces: new Map([['5', image('face 5')]]),
      credits: { fm_5: { author: 'C' } },
    }
    const images = await collectPatchGraphics(
      own,
      { club: ['Flamengo', 'bahia', 'santos', 'without'], face: ['fm_5', 'tm_9'] },
      sources,
    )
    expect([...images.clubLogos.keys()].sort()).toEqual(['bahia', 'flamengo', 'santos'])
    expect(await images.clubLogos.get('flamengo')?.text()).toBe('new flamengo')

    // Opened again, everything is there with the type each image had
    const file = await createElevenPatch({
      meta: { version: '1.0.0', name: 'P' },
      database: { version: '1.0.0' },
      ...images,
    })
    const opened = await readElevenPatch(file)
    expect(opened.clubLogos.get('flamengo')?.type).toBe('image/webp')
    expect(opened.playerFaces.get('tm_9')?.type).toBe('image/jpeg')
    expect(await opened.playerFaces.get('5')?.text()).toBe('face 5')
    expect(opened.credits).toEqual({ tm_9: { author: 'A' }, fm_5: { author: 'C' } })
  })

  it('does not export a patch that lacks an image it should have', async () => {
    const own = { clubLogos: new Map(), playerFaces: new Map(), credits: {} }
    await expect(
      collectPatchGraphics(own, { club: [], face: ['tm_8'] }, sources),
    ).rejects.toThrow('/faces/tm_8.jpg')
  })
})
