# 005. TypeScript 7 for type checking, TypeScript 6 for tools

Date: 2026-12-10. Status: accepted.

## Decision

Install both. Storybook 11 lists TypeScript 5.9 or 6.x as its requirement, because TypeScript 7.0 ships no compiler API:

```json
"@typescript/native": "npm:typescript@7.0.2",
"typescript": "npm:@typescript/typescript6@6.0.2"
```

`tsc` (and so `bun run typecheck` and `bun run build`) runs TypeScript 7. The `typescript`
package name resolves to TypeScript 6 for the tools that import its JavaScript API.

## Who needs the TypeScript 6 API

| Tool                             | Needs the API | Why                                                                         |
| -------------------------------- | ------------- | --------------------------------------------------------------------------- |
| oxlint `--type-aware` (tsgolint) | no            | tsgolint embeds the TypeScript 7 checker                                    |
| Storybook 11 server-side docgen  | yes           | "Projects on TypeScript 7.0 cannot use server-side docgen", 7.1 will        |
| `scripts/conventions.ts`         | yes           | parses source files with `ts.createSourceFile` to find comments and classes |
| `next build` type check          | no            | Next 16 runs the project's `tsc` CLI, not the API (`useTypeScriptCli`)      |
| `tsc` for `typecheck`            | no            | either version works                                                        |

So TypeScript 6 cannot leave until Storybook supports 7.1. The choice is between one package
(TypeScript 6 only) and two (7 for `tsc`, 6 for tools).

## Measurement

`tsc --noEmit --incremental false` over the whole project on an Apple M4, three runs each, both
clean, 2026-12-10:

| Compiler                      | Runs (s)         |
| ----------------------------- | ---------------- |
| 7.0.2 (`tsc`)                 | 0.32, 0.28, 0.27 |
| 6.0.x (`tsc6`, reports 6.0.3) | 1.86, 2.00, 1.92 |

TypeScript 7 checks this project about 7 times faster. `next build` ran its type check in 1.3 s
with it. The second package costs one line in `package.json` and one bump. Two packages win.

## When to change it

When Storybook's server-side docgen supports TypeScript 7.1 and `scripts/conventions.ts` moves to
a parser that does not need the TypeScript 6 API, drop `typescript` and rename
`@typescript/native` back to `typescript`.
