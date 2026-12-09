import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

describe('parseEnv', () => {
  it('reads a full environment', () => {
    expect(
      parseEnv({ NODE_ENV: 'production', PROJECTS_API_URL: 'https://api.example.com/projects' })
    ).toEqual({ NODE_ENV: 'production', PROJECTS_API_URL: 'https://api.example.com/projects' })
  })

  it.each([undefined, '', '   '])('treats PROJECTS_API_URL %o as not set', (value) => {
    expect(parseEnv({ NODE_ENV: 'development', PROJECTS_API_URL: value })).toEqual({
      NODE_ENV: 'development',
      PROJECTS_API_URL: undefined
    })
  })

  it('trims a URL pasted with spaces', () => {
    expect(
      parseEnv({ NODE_ENV: 'test', PROJECTS_API_URL: '  http://localhost:4000/projects ' })
        .PROJECTS_API_URL
    ).toBe('http://localhost:4000/projects')
  })

  it.each(['not a url', 'ftp://example.com/projects', 'javascript:alert(1)', 'api.example.com'])(
    'rejects PROJECTS_API_URL %o and names the variable',
    (value) => {
      expect(() => parseEnv({ NODE_ENV: 'production', PROJECTS_API_URL: value })).toThrow(
        /PROJECTS_API_URL/
      )
    }
  )

  it.each([undefined, '', 'staging', 'PRODUCTION'])('rejects NODE_ENV %o', (value) => {
    expect(() => parseEnv({ NODE_ENV: value })).toThrow(/NODE_ENV/)
  })

  it('ignores variables it does not know', () => {
    expect(parseEnv({ NODE_ENV: 'test', SECRET_TOKEN: 'x' })).not.toHaveProperty('SECRET_TOKEN')
  })
})
