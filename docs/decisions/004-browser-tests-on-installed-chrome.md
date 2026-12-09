# 004. Story tests run in the installed Google Chrome

Date: 2026-12-09. Status: accepted.

## Decision

The `storybook` Vitest project runs every story in headless Google Chrome from
`/Applications` (`playwright({ launchOptions: { channel: 'chrome' } })`), not in Playwright's
own Chromium download.

## Why

- Playwright pins a browser build per release. Every bump downloads another copy (about 150 MB)
  into `~/Library/Caches/ms-playwright`, and old copies stay. The machines this template runs on
  already have Chrome, and the owner tests in Chrome only.
- Nothing to install after `bun install`, so `bun run test` works on a fresh copy.

## When to change it

On a machine without Google Chrome, remove `launchOptions` from `vitest.config.ts` and run
`bunx playwright install chromium-headless-shell` once.

## The story tests must load the styles

Storybook runs through `@storybook/nextjs-vite`, which builds stories with Vite and picks up
`postcss.config.mjs`, so Tailwind runs in the story tests as it does in `next build`. In
vite-template the story tests once ran without Tailwind: every story rendered unstyled, and the
a11y and contrast checks looked at black text on a white page and passed. The Theme stories now
fail when that happens: their `play` asserts the `bg-accent` swatch has a colour. Proof on
2026-12-10: with `postcss.config.mjs` moved away, all three Theme stories failed with
`expected 'rgba(0, 0, 0, 0)' not to be 'rgba(0, 0, 0, 0)'`.

`vitest.config.ts` lists `zod/mini` in `optimizeDeps.include`. Without it, Vite found the
dependency during the first run, reloaded, and the Projects stories failed to load with "Vitest
failed to find the runner".
