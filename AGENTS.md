# AGENTS.md

## Project

Booking calendar SPA («Календарь звонков»): the owner publishes meeting types, a guest books a free slot. The product spec and acceptance criteria live in GitHub issue [#13](https://github.com/s-a-komov/ai-for-developers-project-386/issues/13); `README.md` covers the product and Hexlet constraints.

The app has a real Fastify server with an in-memory store: one process, no auth. The machine-readable contract lives in `spec/`: authored in TypeSpec (`spec/main.tsp`), emitted to OpenAPI (`spec/openapi.yaml`), generated into TypeScript types (`src/shared/api.types.ts`) and a typed client SDK (`src/client/`). Both server and client use the generated contract artifacts. `GET /api/owner` returns the owner profile and schedule constants, `GET /api/meeting-types` lists the three seeded meeting types, `POST /api/meeting-types` creates one with validation and unique id/name (`400 VALIDATION_ERROR`, `409 MEETING_TYPE_EXISTS`), `GET /api/meeting-types/{id}/availability` returns 14 days of free slots computed in `Europe/Moscow`, `POST /api/bookings` books a free slot atomically (`400`, `404`, `409 SLOT_UNAVAILABLE`), and `GET /api/owner/meetings` returns every booking with `end > now` in `start` order. At server startup the store is seeded with three demo bookings relative to Moscow today (`seedDemoBookings: true` in `createApp`); tests opt out by default. `/book` shows the meeting-type list, `/book/:meetingTypeId` shows the 14-day calendar, slots and booking form, and `/owner` shows the owner shell with the «Типы встреч» creation form and the «Предстоящие встречи» table/cards.

## Toolchain and commands

Use mise: `mise.toml` pins Node 26.13.0, pnpm 12.6.0, hk 2.15.0, pitchfork 2.37.0. Avoid npm/yarn and system Node.

- `mise install` — install tools; the `postinstall` hook also runs dependency install.
- `mise run setup` — install dependencies, Git hooks (`hk install --mise`) and Playwright Chromium; run once per clone.
- `mise run check` — full gate: TypeSpec compile + OpenAPI drift check, `openapi-typescript --check`, generated client SDK drift check, `oxlint`, `tsc -b`, API tests, UI tests and the Playwright smoke test. CI runs exactly this.
- `mise run check:fast` — the same gate without the browser smoke test; the pre-commit hook (`hk.pkl`) runs this.
- `mise run contract:generate` — one command for the whole chain: TypeSpec → OpenAPI, shared TS types and the client SDK.
- `mise run dev` — Vite on `127.0.0.1:5173` in the foreground; it proxies `/api` to the Fastify server.
- `mise run dev:server` — Fastify API on `127.0.0.1:3000` in watch mode (needed alongside `mise run dev` for a working app).
- `mise run build`, `mise run lint`, `mise run typecheck`, `mise run test` — individual steps; `test` runs API and UI tests.
- `mise run contract:check`, `mise run test:api`, `mise run test:ui`, `mise run test:browser` — focused steps used by the gates.
- `mise run test -- src/App.test.tsx` — single test file.
- `mise daemons start|status|stop` — Vite as a background daemon (group `default`, port 5173).
- `mise run install` uses `--frozen-lockfile`. After adding/updating dependencies run `mise exec -- pnpm add <pkg>` (or `mise exec -- pnpm install`) so the lockfile is updated.

## Gotchas

- TypeScript 7 removed `baseUrl`. Keep the `@/*` alias only in `tsconfig.app.json` `paths`; adding `baseUrl` makes `tsc -b` fail. Vite has the same alias in `vite.config.ts`.
- The Vite daemon must bind `127.0.0.1:5173`: default `localhost` binds `::1` on Windows, so pitchfork's `ready_port` (127.0.0.1) hangs forever. Keep the `dev` task flags in sync with `[daemons.vite]`.
- hk's `pre-commit` runs `mise run check:fast` and stashes unstaged/untracked files. Stage new config files (e.g. `mise.toml`, `hk.pkl`, `AGENTS.md`) before committing, otherwise mise sees no tasks and the hook fails.
- Do not edit or rename `.github/workflows/hexlet-check.yml` or the repository — required by Hexlet.
- `oxlint` warns about `only-export-components` in generated `src/components/ui/{button,badge,tabs}.tsx`. This is expected; don't refactor generated components to silence it.
- `openapi-typescript@7.13.0` needs TypeScript 5.x while the project uses TypeScript 7. Do not run the root `openapi-typescript` binary (it crashes); use `mise run contract:generate` / `mise run contract:check`, which run the pinned generator through `pnpm dlx` with `typescript@5.9.3`.
- `@hey-api/openapi-ts@0.99.0` has the same TypeScript 7 problem (`ts.SyntaxKind` is unavailable). It is also run through `pnpm dlx` with `typescript@5.9.3` by `mise run contract:generate`; its config is `openapi-ts.config.mjs` and output is `src/client/`. Do not run the local `openapi-ts` binary directly.
- `src/client/` is generated (client bundle, `sdk.gen.ts`, `types.gen.ts`) and committed. Never edit it by hand: change `spec/main.tsp`, run `mise run contract:generate`, and let `mise run contract:check` verify the drift. `src/lib/api.ts` is the hand-written adapter that calls the generated SDK and maps errors to `ApiError`.
- shadcn/ui v4 is configured in `components.json` (`radix-nova`, neutral, lucide). Add components with `pnpm dlx shadcn@latest add <name> -y`. `cn` is re-exported from `src/lib/utils.ts` (package `cn`); import it as `{ cn } from '@/lib/utils'`.
- Theming is custom (`src/components/theme/*`, `src/hooks/use-theme.ts`), not `next-themes`; the Sonner toaster already uses it. Any component calling `useTheme` must be inside `ThemeProvider`.
- jsdom has no `matchMedia`; `src/test/setup.ts` mocks it. The smoke test renders `<App />`, including `BrowserRouter`, so router tests must set history or render inside a router.
- UI copy is Russian — keep it that way. Tailwind v4 has no `tailwind.config`; theme tokens are in `src/index.css`.
- `src/components/ui/*` is shadcn-generated. Prefer composing over editing; regeneration overwrites changes.

## Commits

Follow [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <summary>`.

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, plus `merge` for Git merge commits (see below).
- Summary: imperative mood, lowercase, no trailing period, about 72 characters max.
- Scope is optional; use the affected area (`booking`, `owner`, `ui`, `mise`, `ci`).
- Breaking changes: add `!` after the type/scope and a `BREAKING CHANGE:` footer.
- `merge:` is reserved for Git merge commits, e.g. `merge: ticket 20 handoff`. These commits keep the history readable and are exempt from the ticket-footer and English-summary rules; do not use `merge` for regular changes.
- Every commit references its ticket in the footer: `Refs: #<issue>`. Use `Closes: #<issue>` instead when the commit completes the ticket; `Closes` closes it on merge. There are no ticketless commits: if no ticket exists, create one first.
- Examples: `feat(booking): add time-slot picker`, `fix(mise): bind dev server to 127.0.0.1`, `docs: describe mise setup`.
- Example with a ticket:
  ```
  feat(booking): add time-slot picker

  Refs: #17
  ```
- Write summaries in English, matching the existing history.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues for `s-a-komov/ai-for-developers-project-386` and are managed with the `gh` CLI (pinned in `mise.toml`). See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles map 1:1 to `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the repo root and ADRs in `docs/adr/`. See `docs/agents/domain.md`.

## Where things live

- Entry: `src/main.tsx` → `src/App.tsx` (providers, router, toaster).
- Layout/nav: `src/components/layout/*`; routes: `src/pages/*`.
- Server: `server/index.ts` starts Fastify (and enables demo-booking seeding), `server/app.ts` is the injectable app factory, `server/store.ts` is the in-memory store, `server/seed.ts` holds the three demo meeting types and the three demo bookings relative to Moscow today.
- Contract: `spec/main.tsp` + `spec/tspconfig.yaml`; generated OpenAPI in `spec/openapi.yaml`; generated types in `src/shared/api.types.ts`; generated client SDK in `src/client/` with config `openapi-ts.config.mjs` (none of the generated artifacts are edited by hand).
- Release: `release-please-config.json` + `.release-please-manifest.json`, workflow `.github/workflows/release-please.yml` (runs on pushes to `main`).
- Client API access: `src/lib/api.ts` (adapter over the generated `src/client/` SDK); async loading state: `src/hooks/use-async-data.ts`.
- Tests: API `server/app.test.ts`, UI `src/App.test.tsx` with `src/test/mock-api.ts`, browser smoke `e2e/`.
- Verification: run `mise run check` before finishing. CI: `.github/workflows/ci.yml` (`jdx/mise-action@v5` + Playwright install + `mise run check`).
- Mutation check recorded for spec #13: forcing `isTaken = false` in `server/booking.ts` makes `mise run test:api` fail on the occupied-slot and concurrent `POST` tests (`409` becomes `201`); restore the guard afterwards. See the README section «Проверка теста на конфликт слотов».
