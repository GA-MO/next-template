---
name: add-route
description: Add a page as a Next.js App Router route with a Server Component that loads data, plus loading.tsx, error.tsx with retry, the empty and no-access states, and stories for each. Use when asked for a new page, a new screen or a new URL.
---

# Add a page

1. Read the App Router guides in `node_modules/next/dist/docs/app/` for anything you have not
   used in this Next version (`page`, `loading`, `error`, `route-groups`). Do not code from
   memory.
2. Create the route folder: `src/app/settings/page.tsx` serves `/settings`,
   `src/app/projects/[id]/page.tsx` serves `/projects/:id`. A page whose `loading.tsx` and
   `error.tsx` must not wrap later routes sits in a route group, as `src/app/(projects)/` does.
3. Put route-only code in a private folder next to it, `src/app/settings/_settings/`: the zod
   schema in `schema.ts`, the loader, pure helpers, views, stories and tests. The `_` prefix keeps
   it out of the routes.
4. Shape the files like `src/app/(projects)/`:
   ```tsx
   export default async function SettingsPage({ searchParams }: PageProps<'/settings'>) {
     const { state } = settingsSearchSchema.parse(await searchParams)
     const result = await loadSettings(state)
     if (result.kind === 'denied') return <SettingsNoAccess />
     return <SettingsView settings={result.settings} />
   }
   ```
   - The page is a Server Component. Interactive parts go in a view with `'use client'` that
     receives data as props. Keep `schema.ts` out of the view's imports (ADR 003).
   - The search schema uses `z.catch(...)` fallbacks and includes `state: previewStateSchema`, so
     `?state=` previews work and a bad link never crashes.
   - `loading.tsx` renders a skeleton shaped like the page. `error.tsx` is a client component that
     calls `retry` inside `useTransition`, like `src/app/(projects)/error.tsx`.
   - Empty data renders `Card` with `state={{ kind: 'empty', ... }}` and a way out.
   - Set `export const metadata = { title: 'Settings' }`.
5. Link to it with `<Link href='/settings'>`. `typedRoutes` fails `typecheck` on a wrong path.
6. Add a `Pages/<Name>` story file with one story per state (ready, empty, long text, loading,
   failed, retrying, no access), like `Projects.stories.tsx`.
7. Check: `bun run typecheck && bun run lint && bun run test`, then `ui-check` on the new URL
   with every `?state=`.
