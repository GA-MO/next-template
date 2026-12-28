# 005. TypeScript 7 for type checking, TypeScript 6 for tools

Date: 2026-12-10. Status: accepted. Facts updated for TypeScript 7.1 on 2026-12-28; the decision
stands.

## Decision

Install both. TypeScript 7.0 exposed its new API only under `typescript/unstable/*`. TypeScript 7.1
moves it to `typescript/sync`, `typescript/async` and `typescript/ast`. It is not the TypeScript 6
API, so a tool has to be ported before it can drop TypeScript 6:

```json
"@typescript/native": "npm:typescript@7.1.2",
"typescript": "npm:@typescript/typescript6@6.0.2"
```

`tsc` (and so `bun run typecheck`) runs TypeScript 7. The `typescript` package name resolves to
TypeScript 6, for the tools that import its JavaScript API and for the type check in `next build`.
Code has to pass both compilers.

## Who needs the TypeScript 6 API

| Tool                             | Needs the API | Why                                                                         |
| -------------------------------- | ------------- | --------------------------------------------------------------------------- |
| oxlint `--type-aware` (tsgolint) | no            | tsgolint embeds the TypeScript 7 checker                                    |
| Storybook 11 server-side docgen  | yes           | 11.0 reads types through the TypeScript 6 API; 11.1.0 (2026-12-22) adds 7.1 |
| `scripts/conventions.ts`         | yes           | parses source files with `ts.createSourceFile` to find comments and classes |
| `next build` type check          | no            | Next 16 runs the CLI of the package named `typescript`, here `tsc6`         |
| `tsc` for `typecheck`            | no            | either version works                                                        |

So TypeScript 6 cannot leave until Storybook 11.1 is in and `scripts/conventions.ts` is ported. The
choice is between one package (TypeScript 6 only) and two (7 for `tsc`, 6 for tools).

## Measurement

`tsc --noEmit --incremental false` over the whole project on an Apple M4, three runs each, both
clean, 2026-12-10:

| Compiler                      | Runs (s)         |
| ----------------------------- | ---------------- |
| 7.0.2 (`tsc`)                 | 0.32, 0.28, 0.27 |
| 6.0.x (`tsc6`, reports 6.0.3) | 1.86, 2.00, 1.92 |

TypeScript 7 checks this project about 7 times faster. `next build` does not get that speed: on
2026-12-28 the process it started was `node_modules/typescript/bin/tsc6`. The second package costs
one line in `package.json` and one bump. Two packages win.

## When to change it

When the template pins Storybook 11.1 or later and `scripts/conventions.ts` moves to a parser that
does not need the TypeScript 6 API, drop `typescript` and rename
`@typescript/native` back to `typescript`.
