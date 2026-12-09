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

afterEach(() => {
  vi.unstubAllGlobals()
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
