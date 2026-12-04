# Design mode

Run the real Illinois Chat frontend with no backend. Every API call is answered
from fixtures in this folder, and you are signed in as a fake user, so you can
click through real pages and change real components without Keycloak, Redis,
Postgres, S3 or any LLM keys.

## Start

```bash
cd apps/frontend
npm install
npm run design      # the app, at http://localhost:3100
npm run storybook   # components and pages one at a time, at http://localhost:6006
```

No `.env` file is needed for either.

## Good places to start

| Page | URL |
| --- | --- |
| Landing page | http://localhost:3100/ |
| Chatbots hub | http://localhost:3100/chatbots |
| Chat with a course bot | http://localhost:3100/CS101/chat |
| Flagship chat | http://localhost:3100/chat |
| Project dashboard | http://localhost:3100/CS101/dashboard |
| Analytics | http://localhost:3100/CS101/analysis |
| LLM settings | http://localhost:3100/CS101/llms |
| New chatbot | http://localhost:3100/new |
| Platform admin | http://localhost:3100/admin?persona=admin |
| Empty chatbot | http://localhost:3100/Empty-Bot/dashboard |

Sending a chat message streams back a canned answer with two citations.

## Switch the signed-in user

Click the 🎨 badge at the bottom left of the app, or add `?persona=` to any URL:

| Persona | Who |
| --- | --- |
| `owner` (default) | Owns CS101, admin of ECE220 |
| `admin` | Platform super admin, can open /admin |
| `student` | Approved on the private ECE220 bot only |
| `anon` | Signed out |

In Storybook, use the **User** and **Theme** menus in the toolbar.

## Change the data

| File | What it controls |
| --- | --- |
| `fixtures/projects.ts` | The chatbots that exist, their cards, settings and document counts |
| `fixtures/chat.ts` | Sidebar conversations, the streamed answer and its sources |
| `fixtures/documents.ts` | The dashboard's documents table, failed uploads and document groups |
| `fixtures/analytics.ts` | Analytics numbers and charts |
| `fixtures/models.ts` | Which LLM providers and models are on |
| `fixtures/platform.ts` | Site-wide banner and navbar branding |
| `personas.ts` | The fake users |

Endpoints map to fixtures in `handlers/`. When a page calls an endpoint that
has no fixture yet, the browser console says
`[design mode] no fixture for GET /api/...` and the call gets `{}`. Add a
handler for it in the matching file in `handlers/`.

Nothing is saved. Forms that "save" succeed but the data resets on reload.

## How it works

- `NEXT_PUBLIC_DESIGN_MODE=true` (set by `npm run design`) makes `_app.tsx`
  render `DesignModeRoot` instead of `KeycloakProvider`. Real builds never set
  it, so none of this code ships.
- `DesignModeRoot` starts a [Mock Service Worker](https://mswjs.io) in the
  browser before the app renders, then provides a fake user through
  react-oidc-context's own `AuthContext`, so every `useAuth()` works unchanged.
- The home page's `getStaticProps` skips Redis in design mode.
- Storybook (`.storybook/`) uses the same handlers and fake user. A story can
  override an endpoint with `parameters.msw.handlers`. See
  `stories/Pages.stories.tsx` for examples of error and empty states.
