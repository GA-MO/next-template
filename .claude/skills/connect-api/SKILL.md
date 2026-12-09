---
name: connect-api
description: Connect a REST endpoint in a Server Component with fetchJson and a zod/mini schema, set its freshness, map failures to page states, and add mutations as Server Actions parsed with zod, with tests for bad payloads. Use when asked to load data from an API, replace sample data with a real endpoint, or add a form or button that changes data.
---

# Connect an API

1. Ask for the endpoint's OpenAPI schema or a real response. Never guess the shape. If the
   backend is not ready, put a sample in the route's `_folder` (`sample.json`) with real-looking
   values and one very long value, as `src/app/(projects)/_projects/` does.
2. Add the base URL to `envSchema` in `src/env.ts` (`z.url({ protocol: /^https?$/ })`) and read
   it as `env.NAME`. Never read `process.env` elsewhere, never hard-code a host (ADR 015).
3. Write the schema in the route's `_folder/schema.ts` with `zod/mini`:
   - `import * as z from 'zod/mini'`, checks through `.check(...)`.
   - Keep calendar dates as ISO strings (`z.iso.date()`) and format them with `timeZone: 'UTC'`,
     so the server and the browser print the same day.
   - Export `type X = z.output<typeof xSchema>`; never write the type by hand.
4. Fetch only from server code, through `fetchJson(url, schema, init)` from
   `src/shared/lib/fetchJson.ts`. It throws `RequestError` with a typed `failure` (network, http
   status, timeout, invalid payload). Requests give up after 10 seconds; pass `timeoutMs` for a
   slow endpoint. No axios, no `fetch` in a client component.
5. Say how fresh the data must be on the request: `{ next: { revalidate: 30 } }`, or
   `{ cache: 'no-store' }` for live data.
6. Write a loader that returns a result union for failures the page explains
   (`isAccessDenied(error)` becomes `{ kind: 'denied' }`) and throws the rest to `error.tsx`.
   Wrap it in React `cache()` like `loadProjects`: `fetchJson` passes a timeout signal, which
   turns off Next's fetch memoization, so without `cache()` a page and its `generateMetadata`
   would each call the API. A
   `RequestError` does not reach `error.tsx` intact, so do not branch on it there (ADR 002).
7. Mutations: a Server Action in `_folder/actions.ts` with `'use server'`. Parse the `FormData`
   with a zod schema, return `{ kind: 'invalid', errors }` or `{ kind: 'saved' }`, then
   `revalidatePath` the pages that show the data. Run it with `useActionState` in the form and
   drive the button's `loading` from its pending flag ([ADR 014](../../../docs/decisions/014-server-actions.md)).
8. A screen that needs a client cache (polling, infinite scroll, optimistic updates across
   screens): add `@tanstack/react-query` through `add-lib`. Ask first.
9. Test the schema and the action with the inputs a careless backend or caller sends: missing
   field, wrong type, empty string, duplicate ids, out-of-range numbers, malformed dates, extra
   fields. Each must fail with a message, not pass with a wrong value. See `projects.test.ts` and
   `loadProjects.test.ts`.
10. Check: `bun run typecheck && bun run lint && bun run test`, then `ui-check` with the API
    stopped to see the error state, and start it again to see Retry load the page.
