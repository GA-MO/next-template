# Design

Product design doc: _link the backend repo's `docs/design.md` here. It owns the goals, users, data
model, API contract, permissions and operations, so this file covers only the frontend._

Keep this file short. Stack choices live in [docs/decisions](decisions/), how to run the app in
the [README](../README.md).

## Routes and screens

_Each route, the screen it shows and the roles that can open it. Code placement follows
[ADR 011](decisions/011-structure.md)._

## State

_What each screen reads from the server, and what lives only in the browser (URL, component state,
storage). The defaults are in [ADR 006](decisions/006-server-state.md)._

### On the Next server

_Each Server Action and route handler: what it does, which backend API it calls and who may call
it. Mutations follow [ADR 014](decisions/014-server-actions.md); secrets come from
[src/env.ts](../src/env.ts) ([ADR 015](decisions/015-env-and-headers.md))._

## UI flows

_Each task a person does, step by step across screens, with what they see when a step fails._

## UI risks

_What could break or confuse people in the UI, and the open questions for the backend or the
designer._
