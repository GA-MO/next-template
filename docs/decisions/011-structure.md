# 011. Code lives next to its route until it has a second user

Date: 2026-12-10. Status: accepted.

## Decision

```
src/app/<route>/page.tsx          the page and its Next files (loading, error, not-found)
src/app/<route>/_<name>/          code only that route uses (schema, loader, views, stories, tests)
src/app/(<group>)/                a route group: shares files without adding a URL segment
src/features/<name>/              a feature used by several routes; others import its index.ts only
src/shared/ui/<Name>/             components with a second user, each with stories
src/shared/lib/                   framework-free helpers with a second user
```

Code starts in the route's `_folder`. The `_` prefix makes it a private folder, so Next never
treats it as a route. It moves to `src/features/<name>/` when a second route needs the feature,
and to `src/shared/` when it is generic (no product words in it). There is no `features/` folder
in the template because the one example page has nothing to share.

The example page lives in the route group `src/app/(projects)/`, so its `loading.tsx` and
`error.tsx` apply to `/` only. Put in `src/app/` directly, they would wrap every route added later.

A `_folder` keeps zod schemas in `schema.ts`, apart from helpers that client components import
(ADR 003).

## Enforced, not described

`scripts/conventions.test.ts` resolves every relative import in `src` and fails when:

- `src/shared` imports from `src/app` or `src/features` (shared code knows no product);
- `src/features` imports from `src/app`;
- a file imports another feature's internals instead of `src/features/<name>` or its `index`.

oxlint's `no-restricted-imports` matches import strings, not resolved paths, so it cannot tell
`../billing/Invoice` inside `features/projects` from the same string elsewhere. The test can.
