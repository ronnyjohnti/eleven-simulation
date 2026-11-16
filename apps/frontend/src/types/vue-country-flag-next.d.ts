declare module 'vue-country-flag-next' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{
    country: string
    size?: string
    rounded?: boolean
    shadow?: boolean
    background?: string
  }>
  export default component
}
