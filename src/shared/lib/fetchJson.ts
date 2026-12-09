import * as z from 'zod/mini'

export type RequestFailure =
  | { kind: 'network' }
  | { kind: 'timeout' }
  | { kind: 'http'; status: number }
  | { kind: 'invalid-response' }

const DEFAULT_TIMEOUT_MS = 10_000
const MAX_TIMEOUT_MS = 2_147_483_647

export interface FetchJsonInit extends RequestInit {
  timeoutMs?: number | undefined
}

export class RequestError extends Error {
  readonly failure: RequestFailure

  constructor(failure: RequestFailure, options?: ErrorOptions) {
    super(failure.kind === 'http' ? `HTTP ${failure.status}` : failure.kind, options)
    this.name = 'RequestError'
    this.failure = failure
  }
}

export async function fetchJson<Schema extends z.core.$ZodType>(
  url: string,
  schema: Schema,
  { timeoutMs = DEFAULT_TIMEOUT_MS, ...init }: FetchJsonInit = {}
): Promise<z.output<Schema>> {
  const timeout = AbortSignal.timeout(checkTimeout(timeoutMs))
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout
  const fail = (cause: unknown, failure: RequestFailure): Error => {
    if (init.signal?.aborted && cause instanceof Error) return cause
    return new RequestError(timeout.aborted ? { kind: 'timeout' } : failure, { cause })
  }

  const response = await fetch(url, { ...init, signal }).catch((cause: unknown) => {
    throw fail(cause, { kind: 'network' })
  })
  if (!response.ok) throw new RequestError({ kind: 'http', status: response.status })

  const body: unknown = await response.json().catch((cause: unknown) => {
    throw fail(cause, { kind: 'invalid-response' })
  })
  return parseResponse(schema, body)
}

function checkTimeout(timeoutMs: number): number {
  if (Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= MAX_TIMEOUT_MS) return timeoutMs
  throw new RangeError(
    `timeoutMs must be a whole number of milliseconds from 1 to ${MAX_TIMEOUT_MS}, got ${timeoutMs}`
  )
}

export function parseResponse<Schema extends z.core.$ZodType>(
  schema: Schema,
  body: unknown
): z.output<Schema> {
  const parsed = z.safeParse(schema, body)
  if (!parsed.success) throw new RequestError({ kind: 'invalid-response' }, { cause: parsed.error })
  return parsed.data
}

export function isAccessDenied(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.failure.kind === 'http' &&
    (error.failure.status === 401 || error.failure.status === 403)
  )
}
