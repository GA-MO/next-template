# AGENTS.md

This repository is a starter for Next.js apps (App Router). A new project is a copy of it, so every
rule here is the new project's rule on day one. Keep it neutral: English only, no client names,
URLs or environment files.

Rules a tool can check are not written here. The tools fail the build instead: `tsconfig`
(strict), `oxlint` (no `any`, no `as`, no `!`, floating promises, React Compiler and Next rules)
and `scripts/conventions.test.ts` (no comments, no arbitrary or unknown Tailwind classes, import
boundaries, banned packages). [ADR 013](docs/decisions/013-checks-are-tests.md) lists every check.
When you catch yourself writing the same rule twice, add a check instead.

## Commands

```sh
bun run dev             # app on :3000, another port with: bun run dev --port 4102
bun run storybook       # components and page states on :6006
bun run typecheck       # next typegen, then tsc 7
bun run lint            # oxlint --type-aware + prettier --check
bun run test            # unit tests + every story in Chrome (a11y, contrast, play)
bun run test:smoke      # clean copy: install, every check, build, next start, headers, 404, env
bun run check:latest    # fails when a dependency is behind its latest major
bun run audit           # known vulnerabilities in the lockfile
```

Before saying a change is done, run `typecheck`, `lint` and `test`. All three must be clean.

## Map

```
src/
  app/                    App Router
    layout.tsx            html, body, header, global CSS
    not-found.tsx         every unknown URL
    (projects)/           the example page, a route group serving /
      page.tsx            Server Component: reads searchParams, loads data, picks the state
      loading.tsx         skeleton shaped like the page
      error.tsx           plain sentence and Retry (error boundary, client)
      _projects/          route-only code: schema, loader, views, stories, tests
  features/<name>/        a slice used by several routes; others import only its index.ts
  shared/ui/<Name>/       components with a second user, each with <Name>.stories.tsx
  shared/lib/             framework-free helpers with a second user
  env.ts                  process.env parsed by zod; next.config.ts runs it at start
  theme.css               the theme: knobs on :root, semantic tokens in @theme
  styles.css              Tailwind import and the few custom utilities
next.config.ts            React Compiler, typed routes, security headers
scripts/                  checks run by Bun and Vitest
docs/design.md            what the frontend does: routes, state, flows, risks
docs/decisions/           one ADR per choice, with evidence
.claude/skills/           recipes for recurring tasks
```

- Colocate first. Code used by one route lives in a `_folder` next to it. Move it to `shared/`
  when a second route uses it, or to `features/<name>/` when a slice outgrows one route
  ([ADR 011](docs/decisions/011-structure.md)).
- `bun.lock` and `next-env.d.ts` are generated. Never edit them by hand.
- `src/app/(projects)/` is a placeholder. When someone asks for "a system to track our assets",
  build it at `/` and let it replace the example route group.
- A change to a flow, entity or boundary updates `docs/design.md` in the same commit.

## Recipes

| Task                                         | Skill                                   |
| -------------------------------------------- | --------------------------------------- |
| New component with stories                   | `.claude/skills/new-component/SKILL.md` |
| New page and route                           | `.claude/skills/add-route/SKILL.md`     |
| Connect an API, or add a mutation            | `.claude/skills/connect-api/SKILL.md`   |
| Add an approved library (form, chart, toast) | `.claude/skills/add-lib/SKILL.md`       |
| Look at the real screen after a UI change    | `.claude/skills/ui-check/SKILL.md`      |

## Talk to the person in their terms

A designer says "this card feels cramped" or "add a page". Reply in plain language: what changed
and where to look. Never ask them where a file goes or which prop to use; decide with these rules.
Ask visually ("tighter or further apart?"), not technically ("gap-2 or gap-3?"). A developer says
"split the component" or "fix the type". Reply technically.

## Server and client

- Components are Server Components unless they need state, effects, event handlers or browser
  APIs. Put `'use client'` on the smallest component that needs it, never on a page or layout.
- A Server Component passes only serialisable props to a client component: data, not functions.
  A `Date` survives; a class instance such as `RequestError` does not.
- `src/env.ts` reads secrets. Import it only from server code (pages, layouts, route handlers,
  Server Actions, `_folder` loaders). In the browser it throws, because `process.env` is empty
  there.

## Components

- Reuse before you write. Run `bun run storybook` and look at `src/shared/ui` first.
- One component configured by props: `<Select label options value error />`. No compound
  components, no UI kit. Base UI (`@base-ui/react`) is the primitive inside, never the API callers
  see ([ADR 007](docs/decisions/007-base-ui-primitives.md)).
- Variants are maps from a union key to classes (`VARIANT_CLASS[variant]`). States that cannot
  coexist are one discriminated union prop (`state={{ kind: 'error', ... }}`), never booleans.
- Style with semantic tokens only: `bg-surface`, `text-fg-muted`, `bg-accent`, `rounded-control`.
  Need a value the theme lacks? Add a semantic token to `src/theme.css`
  ([ADR 009](docs/decisions/009-theme.md)).
- Every component ships a story per state a user can see (default, loading, empty, error,
  disabled, long text) and a `play` test for behaviour.
- Optional props callers may pass as `undefined` are typed `?: T | undefined`.
- Named exports, except where Next requires a default export (`page`, `layout`, `loading`,
  `error`, `not-found`). Props interface `<Component>Props`.

## Data

- Read data in Server Components with `fetch` through `fetchJson(url, schema, init)` from
  `src/shared/lib/fetchJson.ts`. External data is `unknown` until a zod schema parses it. Schemas
  use `zod/mini` ([ADR 006](docs/decisions/006-server-state.md)).
- Say how long a response stays fresh on the request: `{ next: { revalidate: 30 } }`, or
  `cache: 'no-store'` for data that must be live.
- A loader in the route's `_folder` turns failures the page can explain (no access) into a result
  union. Everything else is thrown to `error.tsx`, whose Retry calls Next's `retry()`. Wrap the
  loader in React `cache()`: `fetchJson`'s timeout signal turns off Next's fetch memoization.
- Mutations are Server Actions that parse their input with zod and return a result union
  ([ADR 014](docs/decisions/014-server-actions.md)). Never trust a value because the form
  validated it.
- TanStack Query only when a screen needs a client cache (polling, infinite scroll, optimistic
  updates across screens). Ask first; it is not in the base.
- UI state that should survive a reload goes in the URL (`?q=`). When the server does not need
  it, copy `ProjectsView`: keep the input's text in `useState`, mirror each change to the URL with
  `window.history.replaceState`, and when the value from `useSearchParams` changes (a link, Back,
  Forward) set the state during render, as React's "adjusting state when a prop changes" shows.
  Never drive an input's `value` from `useSearchParams`: Next applies `replaceState` in a
  transition, so the caret jumps to the end when someone edits mid-text.
- Anything persisted (localStorage, cookies) is parsed with a schema on read, with a fallback.
  People already hold the old shape.

## Every page has four states besides ready

```
loading    loading.tsx: skeletons shaped like the final layout, not a centred spinner
empty      Card state "empty" with a way out (clear the search, create the first item)
error      error.tsx: a plain sentence and Retry; never a status code, digest or stack
no access  rendered by the page from the loader's result: who to ask, no retry
```

Preview any state with `?state=loading|empty|error|denied`. It works only in development
(`simulatePreview` in `src/shared/lib/preview.ts`). Never put a state switcher on the page.

## Patterns

| Do                                                           | Do not                                         |
| ------------------------------------------------------------ | ---------------------------------------------- |
| Fetch in the Server Component that renders the data          | `useEffect` + `fetch` in a client component    |
| Derive values during render                                  | Copy props or data into state + effect         |
| Let React Compiler memoise                                   | `useMemo`, `useCallback` or `memo` by hand     |
| `useTransition` or a React 19 action for work a click starts | A hand-rolled `isLoading` boolean              |
| UI state that should survive a reload in the URL (`?q=`)     | Filters in component state                     |
| `next/link` and typed routes (`<Link href='/settings'>`)     | `<a href>` for internal pages                  |
| Dates through `Intl` (`formatBuddhistDate` in `shared/lib`)  | A date library                                 |
| Semantic HTML and labelled controls (`<Field label>`)        | `div` with `onClick`, placeholder as the label |
| `motion-safe:` on decorative animation                       | Animation that ignores reduced motion          |
| A long route file while the design moves                     | Splitting a page into files before a reuse     |

Naming: components and their files PascalCase, other files camelCase, booleans `is`, `has` or
`should`, fixed tables UPPER_SNAKE_CASE, `interface` for props and object shapes, `type` for
unions.

## What the base leaves out, and when to add it

The base ships no CMS, auth, database, global store, date library, form library or UI kit. Add
one only when a real screen needs it, and ask first.

- Database: when the app owns data that no other system owns. Postgres, queried only from server
  code (Server Components, Server Actions, route handlers), with the schema and migrations in the
  repository. If a backend team owns the data, call its API with `fetchJson` instead.
- Auth: when a page shows or changes data that belongs to one person or team. Check the session
  in every Server Action and data loader, not only in `proxy.ts` or a layout; a layout does not
  re-run on every navigation.
- CMS: when people who do not deploy code must edit page content. Use the `payload-site-template`
  flavour rather than bolting a CMS onto this base.
- Form with validation across fields: `@tanstack/react-form` with zod (Standard Schema) inside
  `Field`, submitting to a Server Action. `react-hook-form` for client work that needs the stable
  choice.
- Client cache: `@tanstack/react-query` (above).
- Thai date picker: already in the base (`DatePicker`, react-day-picker and `@daypicker/buddhist`
  in a Base UI Popover). Typed date segments: `react-aria-components` for that one component only.
- Many table rows: `@tanstack/react-virtual` under `DataTable`.
- Chart: `recharts`. Toast: Base UI Toast. Command palette: Base UI Autocomplete in a Dialog. Drag
  and drop: `@atlaskit/pragmatic-drag-and-drop`. Rich text: `@tiptap/react`. Icons:
  `lucide-react`. Motion beyond CSS transitions: `motion`.
- A client store: only for client state that distant screens share, that is not server data and
  does not belong in the URL.

The approved list with versions is [ADR 008](docs/decisions/008-approved-libraries.md); add from
it through the `add-lib` skill.

## Never

1. Install a dependency without asking. Pin it exact, past the 7-day cooldown
   ([ADR 010](docs/decisions/010-supply-chain.md)), and add its row with a measured gzip size to
   [ADR 012](docs/decisions/012-dependencies.md). Only a version that fixes a published advisory
   in a package already pinned may skip the cooldown
   ([ADR 016](docs/decisions/016-security-fix-inside-the-cooldown.md)).
2. Add Dockerfiles, CI pipelines, `.env` files or deployment config to the template.
3. Add a package to `trustedDependencies`. Install scripts stay off.
4. Delete or move files the user did not mention.
5. Refactor in the same change as a design edit.
6. `git push` unless the user asks.
7. Call a visual change done without looking at it: `ui-check` at 375, 768 and 1280, every
   `?state=`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
