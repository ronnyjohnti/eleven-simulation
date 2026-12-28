/// <reference types="vite/client" />

declare module '*.css' {
  const content: string
  export default content
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

/** File names of the images that come with the game; see `vite/bundledGraphics.ts`. */
declare module 'virtual:bundled-graphics' {
  const files: { clubs: string[]; faces: string[] }
  export default files
}
