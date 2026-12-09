# 014. Mutations through Server Actions, parsed with zod

Date: 2026-12-10. Status: accepted.

## Decision

A form or button that changes data calls a Server Action. The action treats its input as
`unknown`, parses it with a zod schema, and returns a result union the form can render. It never
throws for a mistake the person can fix.

```ts
'use server'

import * as z from 'zod/mini'
import { revalidatePath } from 'next/cache'

const renameSchema = z.object({ id: z.string(), name: z.string().check(z.trim(), z.minLength(1)) })

export type RenameResult =
  { kind: 'idle' } | { kind: 'saved' } | { kind: 'invalid'; errors: Record<string, string> }

export async function renameProject(_: RenameResult, form: FormData): Promise<RenameResult> {
  const parsed = renameSchema.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { kind: 'invalid', errors: { name: 'Give the project a name.' } }
  await saveName(parsed.data)
  revalidatePath('/')
  return { kind: 'saved' }
}
```

The form runs it with `useActionState(renameProject, { kind: 'idle' })` and shows
`state.errors.name` under `Field`'s `error`. The pending flag from `useActionState` drives the
button's `loading`.

## Why

- A Server Action is a public POST endpoint. Anyone can call it with any body, so the input must
  be parsed on the server even when the form validated it.
- A result union keeps "invalid input" (shown next to the field) apart from "the server failed"
  (thrown to `error.tsx`), and the form cannot read a field that the current state lacks.
- `revalidatePath` or `revalidateTag` refreshes the Server Components that show the data, so the
  client keeps no copy to update by hand (ADR 006).
- No API route, fetch wrapper or client cache to write for a form.

## Rules

- Check who is calling (session, permission) inside every action that changes data, once auth
  exists. A page that hides the button does not stop the request.
- Return plain data. Never return the raw error, a stack or a database row with fields the person
  should not see.
- The template ships no action because the example page only reads. The `connect-api` skill shows
  where one goes.
