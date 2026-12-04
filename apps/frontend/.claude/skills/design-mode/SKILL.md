---
name: design-mode
description: Use when changing how the Illinois Chat frontend looks or behaves in the browser (layout, styling, copy, components, UI states) without a backend, or when asked to run the app or Storybook for design work.
---

# Design mode for UI work

This frontend can run with no backend. Use it for any visual or UX change.

## Run it

From `apps/frontend`:

- App: `npm run design`, then open http://localhost:3100 (for example `/CS101/chat`, `/chatbots`, `/CS101/dashboard`).
- Storybook: `npm run storybook`, then open http://localhost:6006.

No `.env` is needed. Do not try to start Keycloak, Redis, Postgres or the Python backend, and do not ask for API keys.

Switch the fake user with `?persona=owner|admin|student|anon` on any URL (default `owner`). The super-admin page needs `?persona=admin`.

## Where to make changes

Fair game:
- Components: `src/components/**` (shadcn primitives in `src/components/shadcn/ui/`, feature UI in `src/components/UIUC-Components/`, chat UI in `src/components/Chat/`)
- Styles and tokens: `src/styles/globals.css`, `tailwind.config.ts`
- Page composition: `src/pages/**/*.tsx` (not `src/pages/api`)
- Fake data: `src/design-mode/fixtures/*` and `src/design-mode/handlers/*`
- Stories: `*.stories.tsx` next to a component, or `src/design-mode/stories/`

Leave alone unless asked: `src/pages/api/**`, `src/app/api/**`, `src/server/**`, `src/db/**`, `src/providers/KeycloakProvider.tsx`, auth and data-fetching hooks in `src/hooks/queries/`. Design mode fakes these; changing them won't show up in the UI and can break production.

Follow `apps/frontend/CLAUDE.md` for component conventions (shadcn first, CVA for variants, kebab-case feature folders).

## Showing your work

1. Start `npm run design` (or Storybook) in the background if it isn't running.
2. Open the page you changed and take a screenshot to check it, in light and dark themes if colors changed.
3. If the console shows `[design mode] no fixture for ...`, add a handler in `src/design-mode/handlers/` that returns realistic data, using the real route in `src/pages/api/` for the response shape.
4. To show a state that's hard to reach (empty, error, loading, long text), add or edit a story with a `parameters.msw.handlers` override instead of changing the app's code.

More detail: `src/design-mode/README.md`.
