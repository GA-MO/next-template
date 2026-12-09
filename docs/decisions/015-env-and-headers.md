# 015. Environment checked at start, security headers on every response

Date: 2026-12-10. Status: accepted.

## Environment

`src/env.ts` parses `process.env` with a zod schema and exports the typed result as `env`.
`next.config.ts` calls `parseEnv(process.env)` before anything else, and Next loads the config at
the start of `next dev`, `next build` and `next start`. A bad value stops the command with the
variable's name:

```
⨯ Failed to load next.config.ts
Error: Invalid environment variables:
  PROJECTS_API_URL: must be an http or https URL
```

`next start` exited with code 1 on 2026-12-10, and `test:smoke` checks it. An instrumentation
`register()` hook was tried first: the server logged the error but kept running and answered 500
to every request.

Rules:

- Every variable the app reads is in `envSchema`. Code reads `env.X`, never `process.env.X`.
- An optional variable set to an empty or blank string counts as not set, because `.env` files
  and CI forms write `NAME=` for "no value".
- Variables for the browser need the `NEXT_PUBLIC_` prefix and are inlined at build time. Add them
  to a second schema; never put a secret there.
- The template ships no `.env` file. A project documents its variables in its README.

## Security headers

`next.config.ts` sends these on every response, and `poweredByHeader: false` drops
`x-powered-by: Next.js`:

| Header                      | Value                                                                            | Stops                                                |
| --------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `Content-Security-Policy`   | `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | framing, base tag hijack, form exfiltration, plugins |
| `X-Frame-Options`           | `DENY`                                                                           | framing in old browsers                              |
| `X-Content-Type-Options`    | `nosniff`                                                                        | MIME sniffing                                        |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                                                | full URLs leaking to other sites                     |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()`                                       | the page or an embed asking for devices              |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains`                                            | HTTPS downgrade once a browser has visited           |

The CSP leaves `script-src` and `style-src` open on purpose. A strict script policy needs a nonce
per request from `proxy.ts`, which makes every page dynamic. Add it when the app renders content
other people wrote (comments, CMS rich text), following Next's Content Security Policy guide in
`node_modules/next/dist/docs`.

`browsing-topics=()` was in the first draft of `Permissions-Policy`. Chrome 158 logged
"Unrecognized feature: 'browsing-topics'", so it is out.
