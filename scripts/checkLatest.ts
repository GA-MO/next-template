import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import * as z from 'zod/mini'

const ROOT = path.join(import.meta.dirname, '..')
const README = path.join(ROOT, 'README.md')
const START = '<!-- versions:start -->'
const END = '<!-- versions:end -->'
const DAY_MS = 86_400_000
export const COOLDOWN_DAYS = 7

const manifestSchema = z.object({
  dependencies: z.record(z.string(), z.string()),
  devDependencies: z.record(z.string(), z.string()),
  cooldownExceptions: z.optional(z.unknown())
})

const exceptionsSchema = z.record(
  z.string(),
  z.object({ version: z.string(), advisories: z.array(z.string()) })
)

const packumentSchema = z.object({
  'dist-tags': z.object({ latest: z.string() }),
  time: z.record(z.string(), z.string())
})

export type Packument = z.output<typeof packumentSchema>

export interface CooldownException {
  version: string
  advisories: string[]
}

export interface Pin {
  name: string
  registryName: string
  pinned: string
  exception?: CooldownException | undefined
}

export type Status =
  | { kind: 'latest' }
  | { kind: 'cooldown'; latest: string }
  | { kind: 'patch-behind'; allowed: string }
  | { kind: 'too-new'; allowed: string }
  | { kind: 'security-fix' }
  | { kind: 'stale-exception'; version: string }
  | { kind: 'major-behind'; latest: string }

export interface Row extends Pin {
  latest: string
  allowed: string
  status: Status
}

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/
const ADVISORY = /^(GHSA(-[23456789cfghjmpqrvwx]{4}){3}|CVE-\d{4}-\d{4,})$/

export function readPins(manifest: unknown): Pin[] {
  const parsed = manifestSchema.safeParse(manifest)
  if (!parsed.success) throw new Error('package.json must list dependencies and devDependencies')
  const specs = new Map(
    Object.entries({ ...parsed.data.dependencies, ...parsed.data.devDependencies })
  )
  const exceptions = readExceptions(parsed.data.cooldownExceptions)
  for (const name of exceptions.keys()) {
    if (!specs.has(name))
      throw new Error(`cooldownExceptions names ${name}, which package.json does not pin`)
  }
  return [...specs]
    .map(([name, spec]) => toPin(name, spec, exceptions.get(name)))
    .toSorted((a, b) => a.name.localeCompare(b.name))
}

function readExceptions(raw: unknown): Map<string, CooldownException> {
  if (raw === undefined) return new Map()
  const parsed = exceptionsSchema.safeParse(raw)
  if (!parsed.success)
    throw new Error(
      'cooldownExceptions must map a package to { "version": "1.2.3", "advisories": ["GHSA-…"] }'
    )
  return new Map(
    Object.entries(parsed.data).map(([name, { version, advisories }]) => {
      if (!SEMVER.test(version))
        throw new Error(`cooldownExceptions.${name} must name an exact version, got "${version}"`)
      if (advisories.length === 0)
        throw new Error(`cooldownExceptions.${name} must name the advisories ${version} fixes`)
      const malformed = advisories.find((id) => !ADVISORY.test(id))
      if (malformed !== undefined)
        throw new Error(`cooldownExceptions.${name}: "${malformed}" is not a GHSA or CVE id`)
      if (new Set(advisories).size !== advisories.length)
        throw new Error(`cooldownExceptions.${name} lists an advisory twice`)
      return [name, { version, advisories }]
    })
  )
}

function toPin(name: string, spec: string, exception: CooldownException | undefined): Pin {
  const alias = /^npm:(@?[^@]+)@(.+)$/.exec(spec)
  const registryName = alias?.[1] ?? name
  const pinned = alias?.[2] ?? spec
  if (!SEMVER.test(pinned))
    throw new Error(`${name} must be pinned to an exact version, got "${spec}"`)
  return { name, registryName, pinned, exception }
}

function parts(version: string): [number, number, number] | undefined {
  const match = SEMVER.exec(version)
  if (!match) return undefined
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

function compare(a: [number, number, number], b: [number, number, number]): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

export function newestAllowed(packument: Packument, now: Date): string {
  const latest = packument['dist-tags'].latest
  const latestParts = parts(latest)
  if (!latestParts) throw new Error(`latest tag "${latest}" is not a release version`)
  const cutoff = now.getTime() - COOLDOWN_DAYS * DAY_MS
  const candidates = Object.entries(packument.time).flatMap(([version, published]) => {
    const versionParts = parts(version)
    if (!versionParts || versionParts[0] !== latestParts[0]) return []
    if (compare(versionParts, latestParts) > 0) return []
    if (Date.parse(published) > cutoff) return []
    return [{ version, versionParts }]
  })
  const newest = candidates.toSorted((a, b) => compare(b.versionParts, a.versionParts))[0]
  return newest?.version ?? latest
}

export function classify(
  { pinned, exception }: Pick<Pin, 'pinned' | 'exception'>,
  latest: string,
  allowed: string
): Status {
  const pinnedParts = parts(pinned)
  const latestParts = parts(latest)
  const allowedParts = parts(allowed)
  if (!pinnedParts || !latestParts || !allowedParts)
    throw new Error(`cannot compare ${pinned} with ${latest}`)
  if (pinnedParts[0] < latestParts[0]) return { kind: 'major-behind', latest }
  if (exception && exception.version !== pinned)
    return { kind: 'stale-exception', version: exception.version }
  if (compare(pinnedParts, allowedParts) > 0)
    return exception ? { kind: 'security-fix' } : { kind: 'too-new', allowed }
  if (compare(pinnedParts, allowedParts) < 0) return { kind: 'patch-behind', allowed }
  if (pinned === latest) return { kind: 'latest' }
  return { kind: 'cooldown', latest }
}

export function isFailure(status: Status): boolean {
  return (
    status.kind === 'major-behind' || status.kind === 'too-new' || status.kind === 'stale-exception'
  )
}

function describeStatus(status: Status): string {
  switch (status.kind) {
    case 'latest':
      return 'latest'
    case 'cooldown':
      return `newest allowed (${status.latest} is under ${COOLDOWN_DAYS} days old)`
    case 'patch-behind':
      return `${status.allowed} allowed`
    case 'too-new':
      return `**under ${COOLDOWN_DAYS} days old, use ${status.allowed}**`
    case 'major-behind':
      return `**major behind ${status.latest}**`
    case 'security-fix':
      return 'inside the cooldown, fixes the advisories in cooldownExceptions'
    case 'stale-exception':
      return `**cooldownExceptions names ${status.version}, update or remove it**`
  }
}

export function renderTable(rows: readonly Row[], checkedOn: string): string {
  const lines = rows.map((row) => {
    const label = row.name === row.registryName ? row.name : `${row.name} (${row.registryName})`
    return `| ${label} | ${row.pinned} | ${row.latest} | ${describeStatus(row.status)} |`
  })
  return [
    `Generated by \`bun run check:latest --write\` on ${checkedOn}.`,
    '',
    '| Package | Pinned | Latest on npm | Status |',
    '| --- | --- | --- | --- |',
    ...lines
  ].join('\n')
}

export function replaceSection(readme: string, table: string): string {
  const start = readme.indexOf(START)
  const end = readme.indexOf(END)
  if (start === -1 || end < start) throw new Error(`README.md needs ${START} and ${END} markers`)
  return `${readme.slice(0, start + START.length)}\n\n${table}\n\n${readme.slice(end)}`
}

async function fetchPackument(registryName: string): Promise<Packument> {
  const response = await fetch(`https://registry.npmjs.org/${registryName}`)
  if (!response.ok) throw new Error(`npm registry answered ${response.status} for ${registryName}`)
  return packumentSchema.parse(await response.json())
}

async function main() {
  const now = new Date()
  const pins = readPins(JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')))
  const rows = await Promise.all(
    pins.map(async (pin): Promise<Row> => {
      const packument = await fetchPackument(pin.registryName)
      const latest = packument['dist-tags'].latest
      const allowed = newestAllowed(packument, now)
      return { ...pin, latest, allowed, status: classify(pin, latest, allowed) }
    })
  )
  const table = renderTable(rows, now.toLocaleDateString('en-CA'))
  if (process.argv.includes('--write')) {
    writeFileSync(README, replaceSection(readFileSync(README, 'utf8'), table))
    spawnSync('bunx', ['prettier', '--write', README], { cwd: ROOT, stdio: 'inherit' })
    console.log('Updated the version table in README.md')
  } else {
    console.log(table)
  }
  const failures = rows.filter((row) => isFailure(row.status))
  if (failures.length > 0) {
    console.error(
      `\n${failures.length} package(s) need attention:\n${failures.map((row) => `  ${row.name} ${row.pinned}: ${describeStatus(row.status)}`).join('\n')}`
    )
    process.exitCode = 1
  }
}

if (import.meta.main) await main()
