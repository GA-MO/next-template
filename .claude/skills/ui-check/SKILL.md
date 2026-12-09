---
name: ui-check
description: Open the real page or story in Chrome, screenshot it at 375, 768 and 1280, try every state and check it against the request. Use after every UI change, or when asked how something looks.
---

# Look at the real screen

Never guess what the UI looks like. Go and look.

1. Find a running server. The app answers on `bun run dev` (3000 unless a port was passed),
   Storybook on `bun run storybook` (6006). If none runs, start one yourself and stop it when
   you finish. Never stop a server you did not start; someone may be looking at it.
2. Open it in Chrome through the browser tool you have (Baton, chrome-devtools MCP). Without
   one, use headless Chrome with its own profile:
   ```sh
   SHOT="$(mktemp -d)"
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
     --user-data-dir="$SHOT/profile" --window-size=1280,900 --virtual-time-budget=8000 \
     --screenshot="$SHOT/page.png" "http://localhost:3000/" &
   for i in $(seq 1 30); do [ -s "$SHOT/page.png" ] && break; sleep 1; done
   pkill -f "$SHOT/profile"
   ```
   Headless never exits on its own (the dev server keeps a websocket open), so poll for the file.
3. Shoot every width: 375, 768, 1280, and every state from the map below. A story opens alone at
   `http://localhost:6006/iframe.html?id=<story-id>&viewMode=story`; add
   `&globals=theme:forest` or `theme:ember` for the other themes.

   | State     | App URL (dev only) | What renders               | Story id                      |
   | --------- | ------------------ | -------------------------- | ----------------------------- |
   | ready     | `/`                | the page with sample data  | `pages-projects--ready`       |
   | search    | `/?q=atlas`        | filtered list              | `pages-projects--search`      |
   | no match  | `/?q=zzz`          | empty card, Clear search   | `pages-projects--no-match`    |
   | loading   | `/?state=loading`  | `loading.tsx` skeleton     | `pages-projects--loading`     |
   | empty     | `/?state=empty`    | "No projects yet"          | `pages-projects--no-projects` |
   | error     | `/?state=error`    | `error.tsx`, Try again     | `pages-projects--failed`      |
   | retrying  | click Try again    | disabled Retrying button   | `pages-projects--retrying`    |
   | no access | `/?state=denied`   | who to ask, no retry       | `pages-projects--no-access`   |
   | long text | none               | Thai and long English rows | `pages-projects--long-text`   |
   | not found | `/no-such-page`    | `not-found.tsx`            | none                          |

   A story id is the story's `title` (or its folder path, as in `shared-ui-button`) and export
   name in kebab case, joined by `--`: `Pages/Projects` + `NoAccess` is
   `pages-projects--no-access`. List them all from a running Storybook with
   `curl -s localhost:6006/index.json | bun -e "const j = await Bun.stdin.json(); console.log(Object.keys(j.entries).join('\n'))"`.
   A new page adds its rows here.

4. Use it. Click what a user clicks: open and close popups, press Escape and Tab, Retry with the
   API failing, type a very long value. Ignore Next's dev indicator in the corner; read its issue
   count, though: an issue you did not expect is a bug.
5. Look at each image and answer:
   - Does it match the request, point by point?
   - Is anything broken: overlap, overflow, clipped text, a jump when data arrives?
   - Does spacing and radius match the rest of the page?
   - Does anything look like an admin panel or a template? Fix it.
6. Fix and shoot again until it is right. Delete `$SHOT` when done.
7. Report what changed, the widths and states you checked, and any decision you made.
