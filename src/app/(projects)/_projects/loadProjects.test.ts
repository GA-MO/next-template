import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RequestError } from '../../../shared/lib/fetchJson'
import { loadProjects } from './loadProjects'
import sample from './sample.json'

const env = vi.hoisted(() => {
  const mutable: { NODE_ENV: string; PROJECTS_API_URL: string | undefined } = {
    NODE_ENV: 'development',
    PROJECTS_API_URL: undefined
  }
  return mutable
})

vi.mock('../../../env', () => ({ env }))

function respondWith(body: string, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(new Response(body, { status })))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  env.NODE_ENV = 'development'
  env.PROJECTS_API_URL = undefined
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('loadProjects', () => {
  it('serves the sample when no API is configured', async () => {
    const result = await loadProjects(undefined)
    expect(result.kind === 'ready' && result.projects.length).toBe(sample.projects.length)
  })

  it('fetches the configured API and revalidates it', async () => {
    env.PROJECTS_API_URL = 'https://api.example.com/projects'
    const fetchMock = respondWith(JSON.stringify({ projects: [] }))
    await expect(loadProjects(undefined)).resolves.toEqual({ kind: 'ready', projects: [] })
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('https://api.example.com/projects')
    expect(init?.next).toEqual({ revalidate: 30 })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it.each([401, 403])('turns HTTP %i into the no-access result', async (status) => {
    env.PROJECTS_API_URL = 'https://api.example.com/projects'
    respondWith('{}', status)
    await expect(loadProjects(undefined)).resolves.toEqual({ kind: 'denied' })
  })

  it.each([
    ['a 500', () => respondWith('{}', 500)],
    ['a body that fails the schema', () => respondWith('{"projects":[{"id":1}]}')],
    ['an HTML error page', () => respondWith('<html></html>')]
  ])('throws %s to the error boundary', async (_, respond) => {
    env.PROJECTS_API_URL = 'https://api.example.com/projects'
    respond()
    await expect(loadProjects(undefined)).rejects.toBeInstanceOf(RequestError)
  })

  it('simulates a preview state in development', async () => {
    vi.useFakeTimers()
    const result = loadProjects('denied')
    await vi.runAllTimersAsync()
    await expect(result).resolves.toEqual({ kind: 'denied' })
  })

  it('ignores ?state= outside development', async () => {
    env.NODE_ENV = 'production'
    const result = await loadProjects('error')
    expect(result.kind).toBe('ready')
  })
})
