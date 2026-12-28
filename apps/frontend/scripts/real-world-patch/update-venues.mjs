// Puts the stadiums and companies in the bundled base, without building it all again.
import { readFileSync, writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const FILE = 'public/databases/eleven-real-world-2026.json'
const { module } = await runnerImport(new URL('./venues.ts', import.meta.url).pathname, {
  configFile: false,
})
const base = module.withVenuesAndCompanies(JSON.parse(readFileSync(FILE, 'utf8')))
writeFileSync(FILE, JSON.stringify(base))
console.log(base.database.stadiums.length, 'stadiums', base.database.companies.length, 'companies')
