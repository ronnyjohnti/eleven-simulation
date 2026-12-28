import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

const MODULE_ID = 'virtual:bundled-graphics'
const IMAGE = /\.(png|jpe?g|webp)$/i

/**
 * Names of the crests and photos in `public`. Without them the editor would have to ask the server
 * for thousands of images to find out which ones exist.
 */
export function bundledGraphics(publicDir: string): Plugin {
  const imagesIn = (folder: string) => {
    const path = resolve(publicDir, folder)
    return existsSync(path) ? readdirSync(path).filter((name) => IMAGE.test(name)) : []
  }
  return {
    name: 'bundled-graphics',
    resolveId: (id) => (id === MODULE_ID ? `\0${MODULE_ID}` : null),
    load: (id) =>
      id === `\0${MODULE_ID}`
        ? `export default ${JSON.stringify({ clubs: imagesIn('clubs'), faces: imagesIn('faces') })}`
        : null,
  }
}
