// Puts the quality of the pitches and the bet on youth in the bundled base, without building it all again.
import { readFileSync, writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const FILE = 'public/databases/eleven-real-world-2026.json'
const { module } = await runnerImport(new URL('./habits.ts', import.meta.url).pathname, {
  configFile: false,
})
writeFileSync(FILE, JSON.stringify(module.withHabits(JSON.parse(readFileSync(FILE, 'utf8')))))
