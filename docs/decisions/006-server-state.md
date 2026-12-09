# 006. Server state: Server Components and fetch first

Date: 2026-12-10. Status: accepted.

## Decision

- Pages read data in Server Components. `fetchJson(url, schema, init)` from
  `src/shared/lib/fetchJson.ts` calls `fetch` and parses the body with a zod schema, so external
  data is `unknown` until it passes the boundary.
- Every request gives up after 10 seconds (`AbortSignal.timeout`, failure `timeout`). A server
  that never answers would otherwise hold the render, and the skeleton, for up to five minutes,
  the default header and body timeouts of Node's fetch (undici). Pass `timeoutMs` for an endpoint
  known to be slow.
- That signal opts the request out of Next's fetch memoization, which dedupes identical requests
  within one render. So a loader is wrapped in React `cache()` (`loadProjects`): a page and its
  `generateMetadata` or layout that both call it share one request.
- Freshness is set on the request: `{ next: { revalidate: 30 } }` caches the response for 30
  seconds; `cache: 'no-store'` makes it live.
- A route's loader in `_folder` (`loadProjects.ts`) returns a result union for failures the page
  can explain (`{ kind: 'denied' }` renders "ask an admin") and throws the rest to `error.tsx`.
- No client data library in the base. TanStack Query is added when a screen needs a client cache.
- Mutations go through Server Actions (ADR 014).

## Why

- No loading waterfall in the browser: the server fetches while it renders, and `loading.tsx`
  streams the skeleton first.
- Secrets and API hosts stay on the server. `PROJECTS_API_URL` is never sent to the browser.
- Less JavaScript: the example's client chunks carry no fetch, retry or schema code.
- One owner per kind of state: server data in Server Components, URL state in search params, UI
  state in `useState`. Nothing copies server data into a store.

## When to add TanStack Query

Add `@tanstack/react-query` (ADR 008) when a client component must own server data over time:
polling, infinite scroll, optimistic updates seen on several screens, or data that changes while
the page stays open. Prefill it from the server with `HydrationBoundary` so the first paint still
comes from the Server Component. Ask first; for a page that only reads, `router.refresh()` or a
Server Action's `revalidatePath` is enough.

## Retries

The vite-template base retried once on a network failure or a 5xx. Here the server fetch does not
retry by itself: `error.tsx` shows the failure with Retry, and a person decides. A blind retry on
the server would hold every request back for a failure that rarely fixes itself in a second.

## Preview states

`?state=loading|empty|error|denied` makes the loader simulate that state in development
(`simulatePreview`). `loadProjects` checks `env.NODE_ENV === 'development'`, and `test:smoke`
checks that `?state=error` on a production build still shows projects.
