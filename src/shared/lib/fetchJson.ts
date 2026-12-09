import * as z from 'zod/mini'

export type RequestFailure =
  { kind: 'network' } | { kind: 'http'; status: number } | { kind: 'invalid-response' }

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
  init?: RequestInit
): Promise<z.output<Schema>> {
  const response = await fetch(url, init).catch((cause: unknown) => {
    throw failUnlessAborted(cause, init, { kind: 'network' })
  })
  if (!response.ok) throw new RequestError({ kind: 'http', status: response.status })

  const body: unknown = await response.json().catch((cause: unknown) => {
    throw failUnlessAborted(cause, init, { kind: 'invalid-response' })
  })
  return parseResponse(schema, body)
}

export function parseResponse<Schema extends z.core.$ZodType>(
  schema: Schema,
  body: unknown
): z.output<Schema> {
  const parsed = z.safeParse(schema, body)
  if (!parsed.success) throw new RequestError({ kind: 'invalid-response' }, { cause: parsed.error })
  return parsed.data
}

function failUnlessAborted(
  cause: unknown,
  init: RequestInit | undefined,
  failure: RequestFailure
): Error {
  if (init?.signal?.aborted && cause instanceof Error) return cause
  return new RequestError(failure, { cause })
}

export function isAccessDenied(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.failure.kind === 'http' &&
    (error.failure.status === 401 || error.failure.status === 403)
  )
}
