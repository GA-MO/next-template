# 003. zod/mini at the data boundary

Date: 2026-12-09. Status: accepted.

## Decision

Schemas import `zod/mini` (`import * as z from 'zod/mini'`), not the classic `zod` API.

## Why

Measured in vite-template. Same schema (object, string, number, ISO date, enum) parsed in a
minimal Vite 8 app, gzip -9 of
all JS React 19 baseline 67.5 kB:

| Import     | JS gzip | Cost    |
| ---------- | ------- | ------- |
| `zod`      | 90.8 kB | 23.3 kB |
| `zod/mini` | 72.4 kB | 4.9 kB  |

The classic API's methods cannot be tree-shaken, so every page pays for all of them. In this
template zod runs on the server for page data, so the size matters for client components that
validate forms and for Server Action input shared with the client.

## Keep schemas out of client modules

A client component that imports a module holding a schema ships zod to the browser, even when it
only wanted a type or a helper from that module. On 2026-12-10 the example page's first-load JS
was 229.5 kB gzip while `ProjectsView` imported `projects.ts`, which held both the helpers and the
schemas, and 203.4 kB after the schemas moved to `schema.ts` and the view imported only types from
it (`import type`), measured as gzip -9 of every chunk `next start` served for `/`. So a route's
`_folder` keeps schemas in `schema.ts` and pure helpers in their own file.

## How to write mini schemas

| Classic                      | Mini                                                    |
| ---------------------------- | ------------------------------------------------------- |
| `z.string().min(1)`          | `z.string().check(z.minLength(1))`                      |
| `z.string().trim()`          | `z.string().check(z.trim())`                            |
| `z.number().min(0).max(100)` | `z.number().check(z.gte(0), z.lte(100))`                |
| `x.optional()`               | `z.optional(x)`                                         |
| `x.catch(v)`                 | `z.catch(x, v)`                                         |
| `x.refine(fn)`               | `x.check(z.refine(fn))`                                 |
| `x.transform(fn)`            | `z.pipe(x, z.transform(fn))`                            |
| `schema.safeParse(data)`     | `schema.safeParse(data)` or `z.safeParse(schema, data)` |

`fetchJson` accepts any zod schema (`z.core.$ZodType`), so a project that prefers the classic API
can switch imports without touching it.
