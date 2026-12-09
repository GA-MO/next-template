import * as z from 'zod/mini'

const blankAsUnset = z.pipe(
  z.optional(z.string().check(z.trim())),
  z.transform((value) => (value === '' ? undefined : value))
)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test'], {
    error: 'must be development, production or test'
  }),
  PROJECTS_API_URL: z.pipe(
    blankAsUnset,
    z.optional(z.url({ protocol: /^https?$/, error: 'must be an http or https URL' }))
  )
})

export type Env = z.output<typeof envSchema>

export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = envSchema.safeParse(source)
  if (parsed.success) return parsed.data
  const problems = parsed.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
  throw new Error(`Invalid environment variables:\n${problems.join('\n')}`)
}

export const env = parseEnv(process.env)
