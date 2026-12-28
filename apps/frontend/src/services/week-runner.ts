import { LocalizedError } from '@eleven/simulation-engine'
import type { Save } from '@eleven/shared-types'
import { unwrapReactive } from '@/db/reactiveWrites'
import type { SaveDatabase } from '@/db/saveDatabase'
import { readOlderSetup } from './saved-tactics'
import { advanceCareer, type WeekOutcome } from './week'
import type { WeekRequest, WeekResponse } from './week.worker'

let worker: Worker | undefined

function askWorker(request: WeekRequest): Promise<WeekOutcome> {
  worker ??= new Worker(new URL('./week.worker.ts', import.meta.url), { type: 'module' })
  const current = worker
  return new Promise((resolve, reject) => {
    current.onmessage = ({ data }: MessageEvent<WeekResponse>) => {
      if ('outcome' in data) return resolve(data.outcome)
      const { text, message } = data.error
      reject(text ? new LocalizedError(text, message) : new Error(message))
    }
    current.onerror = (event) => {
      worker = undefined // The next week starts a new one
      current.terminate()
      reject(new Error(event.message || 'The week could not be simulated'))
    }
    current.postMessage(request)
  })
}

/** Advances the career without freezing the screen. Without workers, as in tests, it runs here. */
export function runWeek(db: SaveDatabase, save: Save): Promise<WeekOutcome> {
  const olderSetup = readOlderSetup(save.playerClubId)
  const plainSave = unwrapReactive(save)
  return typeof Worker === 'undefined'
    ? advanceCareer(db, plainSave, olderSetup)
    : askWorker({ save: plainSave, olderSetup })
}
