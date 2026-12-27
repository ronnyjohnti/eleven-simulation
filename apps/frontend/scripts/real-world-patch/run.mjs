import { runnerImport } from 'vite'

const [dataDir, output] = process.argv.slice(2)
if (!dataDir || !output) throw new Error('Usage: node run.mjs <data dir> <output.elevenpatch>')
const { module } = await runnerImport(new URL('./build.ts', import.meta.url).pathname, {
  configFile: false,
})
await module.build(dataDir, output)
