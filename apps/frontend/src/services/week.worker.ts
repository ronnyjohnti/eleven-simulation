import { LocalizedError } from '@eleven/simulation-engine'
import type { LocalizedText, Save } from '@eleven/shared-types'
import { createDb } from '@/db'
import type { SaveDatabase } from '@/db/saveDatabase'
import { advanceCareer, type WeekOutcome } from './week'

export interface WeekRequest {
  save: Save
  olderSetup: string | null
}

export type WeekResponse =
  | { outcome: WeekOutcome }
  | { error: { message: string; text?: LocalizedText } }

self.onmessage = async ({ data }: MessageEvent<WeekRequest>) => {
  // Closed at the end, so that the save can be deleted or updated by the screen
  const db = createDb(data.save.id) as SaveDatabase
  let response: WeekResponse
  try {
    response = { outcome: await advanceCareer(db, data.save, data.olderSetup) }
  } catch (cause) {
    response = {
      error: {
        message: cause instanceof Error ? cause.message : String(cause),
        ...(cause instanceof LocalizedError ? { text: cause.text } : {}),
      },
    }
  } finally {
    db.close()
  }
  self.postMessage(response)
}
