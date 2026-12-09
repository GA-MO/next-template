# 012. Every dependency and why

Date: 2026-12-10. Status: accepted.

Library sizes are minified and gzipped (`bun build --minify --target browser`, then `gzip -9`) for
the exports the template imports, React external except in its own row, measured in vite-template
on 2026-12-10 at the same versions. The whole first load of the example page is 203.4 kB gzip
(ADR 002).

## Runtime

| Package                 | Version | gzip                                                                            | Why                                             |
| ----------------------- | ------- | ------------------------------------------------------------------------------- | ----------------------------------------------- |
| `next`                  | 16.5.0  | about 100 kB client runtime on the example page                                 | App Router, server rendering, routing (ADR 002) |
| `react`, `react-dom`    | 19.3.1  | 65.4 kB (72.0 kB as Next bundles it)                                            | the UI library                                  |
| `zod` (`zod/mini`)      | 4.6.7   | 7.4 kB, 0 kB on the example page (server only)                                  | parse data at the boundary (ADR 003)            |
| `@base-ui/react`        | 1.9.0   | 9.2 kB Field, 22.9 kB Dialog, 40.3 kB Popover, 44.5 kB Select, 62.0 kB all four | accessible primitives (ADR 007)                 |
| `@tanstack/react-table` | 9.3.1   | 11.8 kB                                                                         | `DataTable` sorting and row models (ADR 008)    |
| `react-day-picker`      | 10.0.2  | 23.3 kB with the next row                                                       | the calendar inside `DatePicker`                |
| `@daypicker/buddhist`   | 10.0.2  | (above)                                                                         | Buddhist Era years for `DatePicker`             |

Base UI, TanStack Table and DayPicker load only on pages that use them; the example page uses
Base UI's Field only.

## Tooling (dev only, nothing ships)

| Package                                                                                                            | Why                                            |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| `babel-plugin-react-compiler`                                                                                      | React Compiler, run by `reactCompiler: true`   |
| `tailwindcss`, `@tailwindcss/postcss`                                                                              | styling and the theme                          |
| `@typescript/native` (TS 7), `typescript` (TS 6)                                                                   | type checking and the compiler API (ADR 005)   |
| `@types/react`, `@types/react-dom`, `@types/node`                                                                  | types                                          |
| `oxlint`, `oxlint-tsgolint`                                                                                        | lint, type-aware (ADR 001)                     |
| `prettier`, `prettier-plugin-tailwindcss`                                                                          | format and class order (ADR 001)               |
| `vitest`, `@vitest/browser`, `@vitest/browser-playwright`, `playwright`                                            | unit tests and story tests in Chrome (ADR 004) |
| `storybook`, `@storybook/nextjs-vite`, `@storybook/addon-docs`, `@storybook/addon-a11y`, `@storybook/addon-vitest` | component workshop and story tests             |
| `vite`                                                                                                             | peer of `@storybook/nextjs-vite`               |

## Not here on purpose

`server-only`: Next's bundler resolves `import 'server-only'` without the package, and Next's
types declare it, but Vitest runs modules in plain Node, where the import fails without the
package. `src/env.ts` throws in the browser instead (AGENTS.md). Install it when a module that
must never reach the browser has no such guard.
