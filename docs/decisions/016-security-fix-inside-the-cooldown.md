# 016. A version that fixes a known advisory may skip the cooldown

Date: 2026-12-21. Status: accepted. Amends ADR 010.

## Why

The 7-day cooldown guards against a hijacked release: a week gives the registry and the community
time to catch it. A pin with a published advisory is the opposite case. Its risk is already known,
and waiting out the cooldown keeps it.

On 2026-12-15 Next published 16.5.2 with fixes for 8 advisories that cover 16.0.0 to 16.5.1. The
template pinned 16.5.0, and the newest version the cooldown allowed was 16.5.1, which the same 8
advisories affect. 16.5.2 passes the cooldown on 2026-12-22.

`bun audit` does not catch this case. On 2026-12-21 it answered
`No vulnerabilities found (checked 343 packages)` for `next@16.5.0`, because the advisories were
published on the `vercel/next.js` repository and were not yet in GitHub's global advisory
database (`gh api /advisories/GHSA-4f2j-f7g9-g3gf` answered 404). A person has to declare the
exception.

## Decision

A version that fixes a published advisory in a package the template pins may be pinned inside
the cooldown. Pin the oldest version that fixes the advisories, not the newest one. On
2026-12-21 that was `next` 16.5.2, not 16.5.3. 16.5.3 (2026-12-17) only backports fixes.

Record the exception in `package.json`, next to the pins:

```json
"cooldownExceptions": {
  "next": { "version": "16.5.2", "advisories": ["GHSA-4f2j-f7g9-g3gf", "…"] }
}
```

`bun run check:latest` parses it and acts on each entry as follows:

| The pin                                  | Status in the table                           | Fails |
| ---------------------------------------- | --------------------------------------------- | ----- |
| equals `version` and is inside cooldown  | `inside the cooldown, fixes the advisories …` | no    |
| equals `version` and has passed cooldown | the usual status (`latest`, …)                | no    |
| differs from `version`                   | `cooldownExceptions names …`                  | yes   |
| has no entry and is inside the cooldown  | `under 7 days old, use …` (ADR 010)           | yes   |

The entry needs no weekly edit. It stops mattering once the version is 7 days old. When a later
bump moves the pin to another version, `check:latest` fails until the entry is deleted or
updated, so an old exception never covers a new, unreviewed version. `check:latest` also refuses
an entry for a package that `package.json` does not pin, an inexact version, an empty advisory
list, an id that is not a GHSA or CVE id, and the same id listed twice.

## Install

`bunfig.toml` does not change. Its `minimumReleaseAgeExcludes` matches by package name and stays
until someone removes it, so it would exempt every later version as well. Install the one version
with the exclude flag on the command line instead:

```sh
bun add next@16.5.2 --minimum-release-age-excludes=next,@next/env,@next/swc-darwin-x64,@next/swc-darwin-arm64,@next/swc-linux-x64-gnu,@next/swc-linux-x64-musl,@next/swc-win32-x64-msvc,@next/swc-linux-arm64-gnu,@next/swc-linux-arm64-musl,@next/swc-win32-arm64-msvc
```

List every dependency that the package pins to the same new version (`bun pm view next@16.5.2
dependencies optionalDependencies`). With only `next` excluded, Bun 1.4.4 stopped at
`@next/env@16.5.2 failed to resolve (blocked by minimum-release-age)`. A glob such as `@next/*`
did not match. After the install, `bun.lock` holds the version, and `bun install --frozen-lockfile`
in `test:smoke` installs it without the flag.
