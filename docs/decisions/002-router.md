# 002. Next.js App Router

Date: 2026-12-10. Status: accepted.

## Decision

Use **Next.js 16.5** (16.5.0, the newest past the cooldown; 16.5.1 is under 7 days old) with the
App Router, Turbopack (the default bundler) and `typedRoutes: true`.

## Why

- Pages fetch their data on the server (ADR 006), so the browser downloads markup and the code of
  interactive parts only. The example page ships no zod and no fetch code to the browser.
- The file conventions map one to one onto the states every page needs: `loading.tsx` is the
  skeleton, `error.tsx` is the error with Retry, `not-found.tsx` is the 404.
- `typedRoutes` checks every `<Link href>` against the routes on disk, so a wrong path is a type
  error, not a 404. `PageProps<'/'>` types `params` and `searchParams` per route.
- It is the default for React apps that need a server, and the agent docs ship inside the
  package (`node_modules/next/dist/docs`), versioned with the code.

## Retry

`error.tsx` receives `retry()` since Next 16.2. It re-fetches the segment on the server and
re-renders it, which is what a person means by "try again". `reset()` only re-renders on the
client and would show the same failure. The template wraps `retry` in `useTransition`, so the
button shows "Retrying" while the request runs, then the skeleton, then the page. Recorded on
2026-12-10 with a MutationObserver in Chrome: "Retrying" at 4 ms, skeleton at 62 ms, the next
state at 1277 ms.

## What crosses the server-client boundary

An error thrown in a Server Component reaches `error.tsx` as a plain `Error`. In production its
message is replaced by a digest, and a class such as `RequestError` does not survive. So the page
cannot tell a 403 from a 500 inside `error.tsx`. The loader turns the failures a person can act on
(no access) into a result the page renders, and throws the rest (ADR 006).

## Alternatives considered

- **vite-template** (Vite, TanStack Router and Query): for a pure client app with no server of its
  own, such as a dashboard over an existing API. Smaller first load (121.9 kB gzip against
  203.4 kB here) and no Node server to run.
- **Pages Router**: kept by Next for old apps. New features (Server Components, Server Actions,
  `retry`) are App Router only.

## Size

The example page's first-load JS is 203.4 kB gzip -9 across 11 chunks: every chunk that
`next start` served for `/` on 2026-12-10. React DOM is 72.0 kB of it, the Next client runtime
most of the rest, Base UI's Field about 30 kB.
