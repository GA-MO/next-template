import * as z from 'zod/mini'
import { RequestError } from './fetchJson'

export const previewStateSchema = z.enum(['loading', 'empty', 'error', 'denied'])
export type PreviewState = z.infer<typeof previewStateSchema>

export const SIMULATED_LATENCY_MS = 1200

export function simulatePreview<T>(state: PreviewState, empty: T): Promise<T> {
  return new Promise((resolve, reject) => {
    if (state === 'loading') return
    setTimeout(() => {
      if (state === 'empty') resolve(empty)
      else if (state === 'denied') reject(new RequestError({ kind: 'http', status: 403 }))
      else reject(new RequestError({ kind: 'network' }))
    }, SIMULATED_LATENCY_MS)
  })
}
