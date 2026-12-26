import { describe, expect, it } from 'vitest'
import {
  classify,
  isFailure,
  newestAllowed,
  readPins,
  renderTable,
  replaceSection,
  type Packument
} from './checkLatest'

const NOW = new Date('2026-12-10T12:00:00Z')
const GHSA = 'GHSA-4f2j-f7g9-g3gf'
const FIX = { version: '2.1.2', advisories: [GHSA] }

function packument(latest: string, published: Record<string, string>): Packument {
  return { 'dist-tags': { latest }, time: { created: '2020-01-01T00:00:00Z', ...published } }
}

const DAY_OLD_MAJOR = packument('3.0.0', {
  '1.9.9': '2026-10-01T00:00:00Z',
  '2.4.0': '2026-11-01T00:00:00Z',
  '3.0.0': '2026-12-09T00:00:00Z'
})

function withException(exception: unknown) {
  return () =>
    readPins({
      dependencies: { next: '16.5.2' },
      devDependencies: {},
      cooldownExceptions: exception
    })
}

describe('readPins', () => {
  it('reads exact pins and npm aliases', () => {
    expect(
      readPins({
        dependencies: { react: '19.3.1' },
        devDependencies: { typescript: 'npm:@typescript/typescript6@6.0.2' }
      })
    ).toEqual([
      { name: 'react', registryName: 'react', pinned: '19.3.1' },
      { name: 'typescript', registryName: '@typescript/typescript6', pinned: '6.0.2' }
    ])
  })

  it.each(['^19.3.1', '~1.0.0', 'latest', '*', 'workspace:*', '', 'npm:typescript@^7.0.2'])(
    'rejects the range %o',
    (spec) => {
      expect(() => readPins({ dependencies: { react: spec }, devDependencies: {} })).toThrow(
        /exact version/
      )
    }
  )

  it.each([null, {}, { dependencies: {} }, { dependencies: [], devDependencies: {} }])(
    'rejects a malformed manifest %o',
    (manifest) => {
      expect(() => readPins(manifest)).toThrow(/must list dependencies/)
    }
  )

  it('attaches a cooldown exception to its pin', () => {
    expect(
      readPins({
        dependencies: { next: '16.5.2', react: '19.3.1' },
        devDependencies: {},
        cooldownExceptions: { next: { version: '16.5.2', advisories: [GHSA, 'CVE-2026-12345'] } }
      })
    ).toEqual([
      {
        name: 'next',
        registryName: 'next',
        pinned: '16.5.2',
        exception: { version: '16.5.2', advisories: [GHSA, 'CVE-2026-12345'] }
      },
      { name: 'react', registryName: 'react', pinned: '19.3.1', exception: undefined }
    ])
  })

  it.each([
    null,
    [],
    'next',
    { next: null },
    { next: { version: '16.5.2' } },
    { next: { version: 16, advisories: [GHSA] } },
    { next: { version: '16.5.2', advisories: GHSA } },
    { next: { version: '16.5.2', advisories: [1] } }
  ])('rejects malformed cooldownExceptions %o', (exception) => {
    expect(withException(exception)).toThrow(/cooldownExceptions must map a package/)
  })

  it.each([
    [{ react: FIX }, /names react, which package.json does not pin/],
    [{ constructor: FIX }, /names constructor, which package.json does not pin/],
    [{ next: { version: '^16.5.2', advisories: [GHSA] } }, /exact version, got "\^16.5.2"/],
    [{ next: { version: '', advisories: [GHSA] } }, /exact version, got ""/],
    [{ next: { version: '16.5.2', advisories: [] } }, /must name the advisories 16.5.2 fixes/],
    [{ next: { version: '16.5.2', advisories: [''] } }, /"" is not a GHSA or CVE id/],
    [
      { next: { version: '16.5.2', advisories: ['ghsa-4f2j-f7g9-g3gf'] } },
      /is not a GHSA or CVE id/
    ],
    [
      { next: { version: '16.5.2', advisories: ['GHSA-4f2j-f7g9-g3gf '] } },
      /is not a GHSA or CVE id/
    ],
    [
      { next: { version: '16.5.2', advisories: ['https://github.com/advisories/' + GHSA] } },
      /is not a GHSA or CVE id/
    ],
    [{ next: { version: '16.5.2', advisories: [GHSA, GHSA] } }, /lists an advisory twice/]
  ])('rejects the cooldown exception %o', (exception, message) => {
    expect(withException(exception)).toThrow(message)
  })
})

describe('newestAllowed', () => {
  it('returns latest when it is older than the cooldown', () => {
    expect(newestAllowed(packument('2.1.0', { '2.1.0': '2026-11-01T00:00:00Z' }), NOW)).toBe(
      '2.1.0'
    )
  })

  it('steps back to the newest release in the same major that passed the cooldown', () => {
    const doc = packument('2.1.2', {
      '1.9.9': '2026-12-01T00:00:00Z',
      '2.0.0': '2026-11-01T00:00:00Z',
      '2.1.1': '2026-12-02T00:00:00Z',
      '2.1.2': '2026-12-08T00:00:00Z',
      '2.2.0-beta.1': '2026-11-20T00:00:00Z'
    })
    expect(newestAllowed(doc, NOW)).toBe('2.1.1')
  })

  it('ignores versions above latest, such as a newer backport line', () => {
    const doc = packument('2.0.0', {
      '2.0.0': '2026-11-01T00:00:00Z',
      '2.0.9': '2026-11-02T00:00:00Z'
    })
    expect(newestAllowed(doc, NOW)).toBe('2.0.0')
  })

  it('stays on the last major while the whole new one is younger than the cooldown', () => {
    expect(newestAllowed(DAY_OLD_MAJOR, NOW)).toBe('2.4.0')
  })

  it('takes latest when nothing of the package has passed the cooldown', () => {
    expect(newestAllowed(packument('1.0.0', { '1.0.0': '2026-12-09T00:00:00Z' }), NOW)).toBe(
      '1.0.0'
    )
  })

  it('refuses a prerelease latest tag', () => {
    expect(() => newestAllowed(packument('3.0.0-rc.1', {}), NOW)).toThrow(/not a release/)
  })
})

describe('classify', () => {
  it.each([
    ['2.1.1', '2.1.1', '2.1.1', 'latest'],
    ['2.1.1', '2.1.2', '2.1.1', 'cooldown'],
    ['2.4.0', '3.0.0', '2.4.0', 'cooldown'],
    ['2.1.0', '2.1.2', '2.1.1', 'patch-behind'],
    ['2.1.2', '2.1.2', '2.1.1', 'too-new'],
    ['1.9.9', '2.1.2', '2.1.1', 'major-behind']
  ])('pinned %s with latest %s and allowed %s is %s', (pinned, latest, allowed, kind) => {
    expect(classify({ pinned }, latest, allowed).kind).toBe(kind)
  })

  it.each([
    ['2.4.0', 'cooldown', false],
    ['1.9.9', 'major-behind', true],
    ['3.0.0', 'too-new', true]
  ])('on the day 3.0.0 ships, pinned %s is %s', (pinned, kind, fails) => {
    const status = classify({ pinned }, '3.0.0', newestAllowed(DAY_OLD_MAJOR, NOW))
    expect(status.kind).toBe(kind)
    expect(isFailure(status)).toBe(fails)
  })

  it('allows a day-old major when its exception names the advisories it fixes', () => {
    const exception = { version: '3.0.0', advisories: [GHSA] }
    const allowed = newestAllowed(DAY_OLD_MAJOR, NOW)
    expect(classify({ pinned: '3.0.0', exception }, '3.0.0', allowed).kind).toBe('security-fix')
  })

  it('allows a pin inside the cooldown when its exception names the advisories it fixes', () => {
    expect(classify({ pinned: '2.1.2', exception: FIX }, '2.1.3', '2.1.1')).toEqual({
      kind: 'security-fix'
    })
  })

  it('reports the usual status once the excepted version passes the cooldown', () => {
    expect(classify({ pinned: '2.1.2', exception: FIX }, '2.1.2', '2.1.2').kind).toBe('latest')
    expect(classify({ pinned: '2.1.2', exception: FIX }, '2.1.3', '2.1.2').kind).toBe('cooldown')
    expect(classify({ pinned: '2.1.2', exception: FIX }, '2.1.3', '2.1.3').kind).toBe(
      'patch-behind'
    )
  })

  it('flags an exception left behind when the pin moves to another version', () => {
    expect(classify({ pinned: '2.1.3', exception: FIX }, '2.1.3', '2.1.1')).toEqual({
      kind: 'stale-exception',
      version: '2.1.2'
    })
    expect(classify({ pinned: '2.1.1', exception: FIX }, '2.1.3', '2.1.3').kind).toBe(
      'stale-exception'
    )
  })

  it('still reports a major behind before a stale exception', () => {
    expect(classify({ pinned: '1.0.0', exception: FIX }, '2.1.3', '2.1.1').kind).toBe(
      'major-behind'
    )
  })

  it('fails for a major behind, a pin inside the cooldown, or a stale exception', () => {
    expect(isFailure({ kind: 'major-behind', latest: '2.0.0' })).toBe(true)
    expect(isFailure({ kind: 'too-new', allowed: '2.0.0' })).toBe(true)
    expect(isFailure({ kind: 'stale-exception', version: '2.0.0' })).toBe(true)
    expect(isFailure({ kind: 'security-fix' })).toBe(false)
    expect(isFailure({ kind: 'patch-behind', allowed: '2.0.1' })).toBe(false)
    expect(isFailure({ kind: 'cooldown', latest: '2.0.1' })).toBe(false)
  })

  it('refuses versions it cannot compare', () => {
    expect(() => classify({ pinned: 'next' }, '2.0.0', '2.0.0')).toThrow(/cannot compare/)
  })
})

describe('renderTable', () => {
  it('names the version and status of every package', () => {
    const table = renderTable(
      [
        {
          name: 'react',
          registryName: 'react',
          pinned: '19.3.1',
          latest: '19.3.1',
          allowed: '19.3.1',
          status: { kind: 'latest' }
        },
        {
          name: 'vite',
          registryName: 'vite',
          pinned: '7.0.0',
          latest: '8.4.2',
          allowed: '8.4.1',
          status: { kind: 'major-behind', latest: '8.4.2' }
        }
      ],
      '2026-12-10'
    )
    expect(table).toContain('| react | 19.3.1 | 19.3.1 | latest |')
    expect(table).toContain('| vite | 7.0.0 | 8.4.2 | **major behind 8.4.2** |')
    expect(table).toContain('2026-12-10')
  })

  it('names the advisories behind a pin inside the cooldown', () => {
    const base = { registryName: 'next', latest: '16.5.3', allowed: '16.5.1' }
    const table = renderTable(
      [
        {
          ...base,
          name: 'next',
          pinned: '16.5.2',
          status: { kind: 'security-fix' }
        },
        { ...base, name: 'next', pinned: '16.5.3', status: { kind: 'too-new', allowed: '16.5.1' } },
        {
          ...base,
          name: 'next',
          pinned: '16.5.3',
          status: { kind: 'stale-exception', version: '16.5.2' }
        }
      ],
      '2026-12-21'
    )
    expect(table).toContain(
      '| next | 16.5.2 | 16.5.3 | inside the cooldown, fixes the advisories in cooldownExceptions |'
    )
    expect(table).toContain('| next | 16.5.3 | 16.5.3 | **under 7 days old, use 16.5.1** |')
    expect(table).toContain(
      '| next | 16.5.3 | 16.5.3 | **cooldownExceptions names 16.5.2, update or remove it** |'
    )
  })
})

describe('replaceSection', () => {
  const readme = 'intro\n<!-- versions:start -->\nold\n<!-- versions:end -->\noutro'

  it('replaces only the marked section', () => {
    expect(replaceSection(readme, 'new')).toBe(
      'intro\n<!-- versions:start -->\n\nnew\n\n<!-- versions:end -->\noutro'
    )
  })

  it('fails loudly without markers', () => {
    expect(() => replaceSection('no markers', 'new')).toThrow(/markers/)
  })
})
