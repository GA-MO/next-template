import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RequestError } from './fetchJson'
import { SIMULATED_LATENCY_MS, simulatePreview } from './preview'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

async function settle(promise: Promise<unknown>): Promise<unknown> {
  const settled = promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error })
  )
  await vi.advanceTimersByTimeAsync(SIMULATED_LATENCY_MS)
  return settled
}

describe('simulatePreview', () => {
  it('resolves the empty value after the simulated latency', async () => {
    await expect(settle(simulatePreview('empty', []))).resolves.toEqual({ value: [] })
  })

  it('does not settle before the simulated latency', async () => {
    const spy = vi.fn<(value: unknown) => void>()
    void simulatePreview('empty', []).then(spy)
    await vi.advanceTimersByTimeAsync(SIMULATED_LATENCY_MS - 1)
    expect(spy).not.toHaveBeenCalled()
  })

  it('rejects with a network failure for the error state', async () => {
    const outcome = await settle(simulatePreview('error', []))
    expect(outcome).toEqual({ error: new RequestError({ kind: 'network' }) })
  })

  it('rejects with HTTP 403 for the denied state', async () => {
    const outcome = await settle(simulatePreview('denied', []))
    expect(outcome).toMatchObject({ error: { failure: { kind: 'http', status: 403 } } })
  })

  it('never settles for the loading state', async () => {
    const spy = vi.fn<(value: unknown) => void>()
    void simulatePreview('loading', []).then(spy, spy)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(spy).not.toHaveBeenCalled()
  })
})
