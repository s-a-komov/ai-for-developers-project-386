# AGENTS.md

## Project

Booking calendar SPA («Календарь звонков»): the owner publishes meeting types, a guest books a free slot. Product spec and Hexlet constraints live in `README.md`.

The app is client-only right now: data is an in-memory mock in `src/data/mock.ts`, there is no API/backend, and `/book` and `/owner` are development stubs. Routes `/`, `/book`, `/owner`, `*` are wired in `src/App.tsx`; pages are lazy-loaded and export named components from `src/pages/`.

## Toolchain and commands

Use mise: `mise.toml` pins Node 26.13.0, pnpm 12.6.0, hk 2.15.0, pitchfork 2.37.0. Avoid npm/yarn and system Node.

- `mise install` — install tools; the `postinstall` hook also runs dependency install.
- `mise run setup` — install dependencies and Git hooks (`hk install --mise`); run once per clone.
- `mise run check` — canonical gate: install → `oxlint` → `tsc -b` → Vitest. CI and the pre-commit hook run exactly this.
- `mise run dev` — Vite on `127.0.0.1:5173` in the foreground.
- `mise run build`, `mise run lint`, `mise run typecheck`, `mise run test` — individual steps.
- `mise run test -- src/App.test.tsx` — single test file.
- `mise daemons start|status|stop` — Vite as a background daemon (group `default`, port 5173).
- `mise run install` uses `--frozen-lockfile`. After adding/updating dependencies run `mise exec -- pnpm add <pkg>` (or `mise exec -- pnpm install`) so the lockfile is updated.

## Gotchas

- TypeScript 7 removed `baseUrl`. Keep the `@/*` alias only in `tsconfig.app.json` `paths`; adding `baseUrl` makes `tsc -b` fail. Vite has the same alias in `vite.config.ts`.
- The Vite daemon must bind `127.0.0.1:5173`: default `localhost` binds `::1` on Windows, so pitchfork's `ready_port` (127.0.0.1) hangs forever. Keep the `dev` task flags in sync with `[daemons.vite]`.
- hk's `pre-commit` runs `mise run check` and stashes unstaged/untracked files. Stage new config files (e.g. `mise.toml`, `hk.pkl`, `AGENTS.md`) before committing, otherwise mise sees no tasks and the hook fails.
- Do not edit or rename `.github/workflows/hexlet-check.yml` or the repository — required by Hexlet.
- `oxlint` warns about `only-export-components` in generated `src/components/ui/{button,badge,tabs}.tsx`. This is expected; don't refactor generated components to silence it.
- shadcn/ui v4 is configured in `components.json` (`radix-nova`, neutral, lucide). Add components with `pnpm dlx shadcn@latest add <name> -y`. `cn` is re-exported from `src/lib/utils.ts` (package `cn`); import it as `{ cn } from '@/lib/utils'`.
- Theming is custom (`src/components/theme/*`, `src/hooks/use-theme.ts`), not `next-themes`; the Sonner toaster already uses it. Any component calling `useTheme` must be inside `ThemeProvider`.
- jsdom has no `matchMedia`; `src/test/setup.ts` mocks it. The smoke test renders `<App />`, including `BrowserRouter`, so router tests must set history or render inside a router.
- UI copy is Russian — keep it that way. Tailwind v4 has no `tailwind.config`; theme tokens are in `src/index.css`.
- `src/components/ui/*` is shadcn-generated. Prefer composing over editing; regeneration overwrites changes.

## Commits

Follow [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <summary>`.

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Summary: imperative mood, lowercase, no trailing period, about 72 characters max.
- Scope is optional; use the affected area (`booking`, `owner`, `ui`, `mise`, `ci`).
- Breaking changes: add `!` after the type/scope and a `BREAKING CHANGE:` footer.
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
- Layout/nav: `src/components/layout/*`; routes: `src/pages/*`; mock owner: `src/data/mock.ts`.
- Verification: run `mise run check` before finishing. CI: `.github/workflows/ci.yml` (`jdx/mise-action@v5` + `mise run check`).
