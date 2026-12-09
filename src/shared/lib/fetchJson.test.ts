import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  fetchJson,
  isAccessDenied,
  parseResponse,
  RequestError,
  type RequestFailure
} from './fetchJson'

const schema = z.object({ name: z.string() })

function respondWith(body: BodyInit | null, init?: ResponseInit) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(body, init)))
  )
}

async function failureOf(promise: Promise<unknown>): Promise<RequestFailure> {
  const error: unknown = await promise.catch((caught: unknown) => caught)
  if (!(error instanceof RequestError))
    throw new Error(`Expected RequestError, got ${String(error)}`)
  return error.failure
}

function abortReason(signal: AbortSignal | null | undefined): Promise<unknown> {
  return new Promise((resolve) => {
    signal?.addEventListener('abort', () => resolve(signal.reason))
  })
}

function hangUntilAborted() {
  const fetch = vi.fn<typeof globalThis.fetch>(async (_, init) => {
    throw await abortReason(init?.signal)
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

function stallBodyUntilAborted() {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((_, init) => {
      const body = new ReadableStream({
        start: async (controller) => {
          controller.error(await abortReason(init?.signal))
        }
      })
      return Promise.resolve(new Response(body))
    })
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('fetchJson', () => {
  it('returns parsed data', async () => {
    respondWith(JSON.stringify({ name: 'Atlas' }))
    await expect(fetchJson('/x', schema)).resolves.toEqual({ name: 'Atlas' })
  })

  it('drops fields the schema does not name', async () => {
    respondWith(JSON.stringify({ name: 'Atlas', secret: 'token' }))
    await expect(fetchJson('/x', schema)).resolves.toEqual({ name: 'Atlas' })
  })

  it.each([
    ['wrong shape', JSON.stringify({ name: 42 })],
    ['JSON null', 'null'],
    ['an HTML page', '<!doctype html><html></html>'],
    ['an empty body', '']
  ])('rejects %s as an invalid response', async (_, body) => {
    respondWith(body)
    await expect(failureOf(fetchJson('/x', schema))).resolves.toEqual({ kind: 'invalid-response' })
  })

  it.each([404, 500, 503, 401])('reports HTTP %i with its status', async (status) => {
    respondWith('{}', { status })
    await expect(failureOf(fetchJson('/x', schema))).resolves.toEqual({ kind: 'http', status })
  })

  it('reports a network failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    )
    await expect(failureOf(fetchJson('/x', schema))).resolves.toEqual({ kind: 'network' })
  })

  it('lets an abort through untouched so the router can ignore it', async () => {
    const controller = new AbortController()
    controller.abort()
    const abortError = new DOMException('Aborted', 'AbortError')
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(abortError))
    )
    await expect(fetchJson('/x', schema, { signal: controller.signal })).rejects.toBe(abortError)
  })
})

describe('fetchJson timeout', () => {
  it('gives up after 10 seconds unless told otherwise', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    respondWith(JSON.stringify({ name: 'Atlas' }))
    await fetchJson('/x', schema)
    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000)
  })

  it('reports a server that never answers as a timeout', async () => {
    hangUntilAborted()
    await expect(failureOf(fetchJson('/x', schema, { timeoutMs: 20 }))).resolves.toEqual({
      kind: 'timeout'
    })
  })

  it('reports a body that stops arriving as a timeout', async () => {
    stallBodyUntilAborted()
    await expect(failureOf(fetchJson('/x', schema, { timeoutMs: 20 }))).resolves.toEqual({
      kind: 'timeout'
    })
  })

  it('still times out when the caller passes its own signal', async () => {
    hangUntilAborted()
    const controller = new AbortController()
    const request = fetchJson('/x', schema, { signal: controller.signal, timeoutMs: 20 })
    await expect(failureOf(request)).resolves.toEqual({ kind: 'timeout' })
  })

  it('lets the caller abort before the timeout', async () => {
    hangUntilAborted()
    const controller = new AbortController()
    const request = fetchJson('/x', schema, { signal: controller.signal })
    const reason = new DOMException('Left the page', 'AbortError')
    controller.abort(reason)
    await expect(request).rejects.toBe(reason)
  })

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 31])(
    'rejects a timeout of %d ms before any request',
    async (timeoutMs) => {
      const fetch = hangUntilAborted()
      await expect(fetchJson('/x', schema, { timeoutMs })).rejects.toThrow(RangeError)
      expect(fetch).not.toHaveBeenCalled()
    }
  )
})

describe('isAccessDenied', () => {
  it.each([401, 403])('is true for HTTP %i', (status) => {
    expect(isAccessDenied(new RequestError({ kind: 'http', status }))).toBe(true)
  })

  it.each<unknown>([
    new RequestError({ kind: 'http', status: 404 }),
    new RequestError({ kind: 'network' }),
    new Error('403'),
    { failure: { kind: 'http', status: 403 } },
    undefined
  ])('is false for %o', (error) => {
    expect(isAccessDenied(error)).toBe(false)
  })
})

describe('parseResponse', () => {
  it('returns the parsed value', () => {
    expect(parseResponse(schema, { name: 'Atlas' })).toEqual({ name: 'Atlas' })
  })

  it.each<unknown>([undefined, null, '', 0, [], { name: null }, { title: 'Atlas' }])(
    'throws an invalid-response RequestError for %o',
    (body) => {
      expect(() => parseResponse(schema, body)).toThrow(RequestError)
    }
  )
})
