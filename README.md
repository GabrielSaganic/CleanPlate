# CleanPlate: AI Recipe Manager & Smart Shopping Companion

Paste any recipe link (or raw text) and get a clean recipe, a tappable pantry and shopping checklist, a Cook Mode that keeps your screen awake, and an AI Sous-Chef that handles substitutions, scaling and dietary changes.

Built for phones first: one-handed use in the grocery store and messy-handed use in the kitchen.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Lucide · Supabase (Postgres, RLS, Google OAuth via `@supabase/ssr`) · Anthropic Claude API (structured outputs) · cheerio · Vercel.

---

## Features

| Feature | Where |
| --- | --- |
| Paste a URL or raw text → structured recipe (JSON-LD `schema.org/Recipe` first, cleaned page text as fallback) | `/` · `POST /api/parse-recipe` |
| Pantry / shopping checklist: whole-row tap targets, "Need to Buy (X)" / "Have at Home (Y)" tabs, grouped by aisle, **Copy Shopping List** (WhatsApp/Notes friendly), saved to Supabase | Recipe page |
| Cook Mode: **Keep Screen Awake** (Screen Wake Lock API with a fallback message), tap a step to keep your place | Recipe page |
| AI Sous-Chef: substitution checks, scaling, dietary swaps. Returns a reply and an updated recipe, applied with **Apply Changes to Recipe** | Bottom sheet on phones, side panel on `lg:` · `POST /api/ai-edit` |
| Personal cookbook with a Private/Public switch | `/dashboard`, recipe page |
| Public feed with search and **Save to My Cookbook** (copies the recipe) | `/explore` |
| Google sign-in via Supabase Auth, works on `localhost:3000` and every `*.vercel.app` URL | `/auth/callback` |

Visitors who aren't signed in can browse Explore and try the parser. They need to sign in to save recipes, keep checklist state, use the Sous-Chef or publish.

---

## Project structure

```
.
├── supabase/migrations/0001_init.sql   # Table, triggers, RLS policies (run in the SQL Editor)
├── .env.example                         # Environment variables template
└── src/
    ├── proxy.ts                         # Next 16 "proxy" (formerly middleware): refreshes the Supabase session
    ├── app/
    │   ├── layout.tsx                   # Shell: sticky top bar, bottom nav on phones
    │   ├── page.tsx                     # Home: hero + recipe ingestion
    │   ├── explore/page.tsx             # Public feed (is_public = true) + search
    │   ├── dashboard/page.tsx           # "My Recipes"
    │   ├── recipe/[id]/page.tsx         # Recipe detail (owner or viewer mode)
    │   ├── recipe/[id]/not-found.tsx
    │   ├── auth/callback/route.ts       # OAuth code → session exchange
    │   ├── auth/error/page.tsx
    │   ├── auth/safe-next.ts            # Open-redirect guard for ?next=
    │   ├── api/parse-recipe/route.ts    # maxDuration = 60
    │   ├── api/ai-edit/route.ts         # maxDuration = 60, requires sign-in
    │   ├── error.tsx · not-found.tsx · globals.css
    ├── components/
    │   ├── site-header.tsx · bottom-nav.tsx · nav-items.ts
    │   ├── auth-button.tsx · google-icon.tsx
    │   ├── recipe-ingest.tsx            # URL / raw-text tabs, progress, error states, draft persistence
    │   ├── recipe-card.tsx · skeletons.tsx · error-state.tsx
    │   └── recipe/
    │       ├── recipe-view.tsx          # Draft / owner / viewer recipe screen and persistence
    │       ├── ingredient-checklist.tsx
    │       ├── instruction-steps.tsx
    │       ├── cook-mode-toggle.tsx
    │       └── sous-chef.tsx            # Bottom sheet (mobile) / sticky panel (lg:)
    ├── hooks/  use-user.ts · use-wake-lock.ts · use-media-query.ts
    └── lib/
        ├── recipe-schema.ts             # Zod schemas: app validation, LLM output, API contracts
        ├── scrape.ts                    # Safe fetch (SSRF guard, size and time limits) + JSON-LD / text extraction
        ├── ai.ts                        # Claude calls with structured outputs, prompts, error mapping
        ├── data.ts                      # Server-side Supabase queries
        ├── format.ts · cx.ts · auth-client.ts
        └── supabase/  client.ts · server.ts · proxy.ts · env.ts
```

### Data model

`public.recipes`

| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid → `auth.users` | defaults to `auth.uid()`, can't be changed after insert |
| `title`, `description`, `prep_time`, `cook_time` | text | |
| `servings` | int, nullable | |
| `ingredients` | jsonb array | `{ id, amount, unit, item, category, notes, in_pantry }` |
| `instructions` | jsonb array | ordered step strings |
| `source_url` | text | |
| `is_public` | bool | default `false` |
| `author_name` | text | copied at save time so the public feed never reads `auth.users` |
| `forked_from` | uuid, nullable | set when saved from someone else's public recipe |
| `created_at`, `updated_at` | timestamptz | `updated_at` maintained by a trigger |

**RLS:** anyone (`anon`, `authenticated`) can `SELECT` rows where `is_public = true`. Owners can `SELECT/INSERT/UPDATE/DELETE` their own rows (`auth.uid() = user_id`). `anon` has no write grants at all.

---

## Setup guide

### 1. Supabase project and database

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor → New query**, paste all of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) and click **Run**. The script is safe to run again.
3. Open **Project Settings → API** (or the **Connect** button) and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key (called the *publishable* key in newer projects) → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Note your **project ref** (the `xxxx` in `https://xxxx.supabase.co`) for the next step.

### 2. Google OAuth client (Google Cloud Console)

1. Go to [console.cloud.google.com](https://console.cloud.google.com/) and create or select a project.
2. **APIs & Services → OAuth consent screen** (Google Auth Platform → Branding/Audience):
   - User type **External**, app name "CleanPlate", support email, developer contact email.
   - Scopes: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   - While in **Testing**, add your Google account under **Test users**, or click **Publish app**.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type **Web application**.
   - **Authorized JavaScript origins:**
     - `http://localhost:3000`
     - `https://<your-app>.vercel.app` (and your custom domain, if any)
   - **Authorized redirect URIs:** exactly one, the Supabase callback (not the app's):
     - `https://<project-ref>.supabase.co/auth/v1/callback`
4. Copy the **Client ID** and **Client secret**.

### 3. Enable Google in Supabase

1. Supabase Dashboard → **Authentication → Sign In / Providers → Google**.
2. Turn it on, paste the **Client ID** and **Client secret**, and save.
3. **Authentication → URL Configuration:**
   - **Site URL:** your production URL, e.g. `https://<your-app>.vercel.app`
   - **Redirect URLs** (add each):
     - `http://localhost:3000/**`
     - `https://<your-app>.vercel.app/**`
     - `https://*-<your-vercel-team-slug>.vercel.app/**` (preview deployments)

   The app always sends `redirectTo = <current origin>/auth/callback?next=<path>`, so any origin on this list works without code changes.

### 4. Local environment

```bash
cp .env.example .env.local
# fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, ANTHROPIC_API_KEY
npm install
npm run dev
```

Open <http://localhost:3000>. Test on a phone on the same Wi-Fi with `npm run dev -- -H 0.0.0.0` and your computer's LAN IP. Google sign-in only works on origins you added in steps 2 and 3. Wake Lock and the Clipboard API need HTTPS or `localhost`.

| Variable | Where it's used | Exposed to browser |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | all Supabase clients | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | all Supabase clients (RLS enforced) | yes |
| `ANTHROPIC_API_KEY` | `/api/parse-recipe`, `/api/ai-edit` | **no** |
| `ANTHROPIC_MODEL` (optional) | override the default `claude-opus-5-5` | no |

### 5. Deploy to Vercel

1. Push the repo to GitHub, GitLab or Bitbucket.
2. In [vercel.com/new](https://vercel.com/new), import the repo. The framework is detected as Next.js; keep the default build settings.
3. **Settings → Environment Variables:** add the three variables above for **Production**, **Preview** and **Development**.
4. Deploy. Then:
   - Add the production URL to Google **Authorized JavaScript origins** (step 2) and Supabase **Site URL / Redirect URLs** (step 3).
   - For preview deployments, keep the wildcard `https://*-<team-slug>.vercel.app/**` redirect URL in Supabase.
5. Both AI routes export `maxDuration = 60`, which every Vercel plan allows.

### Smoke test checklist

- [ ] Home → paste a recipe URL → recipe preview appears with ingredients grouped by aisle.
- [ ] "Paste Raw Text" tab parses pasted text.
- [ ] Sign in with Google → you return to the same page and the preview is still there → **Save to My Cookbook**.
- [ ] Tap ingredients → they move between tabs → reload → state is kept.
- [ ] **Copy Shopping List** → paste into Notes or WhatsApp.
- [ ] Cook Mode on → screen stays on. Tap a step → it's highlighted.
- [ ] Sous-Chef: "Scale this to 5 servings" → **Apply Changes to Recipe** → reload → changes are kept.
- [ ] Switch to **Public** → the recipe appears on `/explore` in a private window → another account can **Save to My Cookbook**.

---

## Implementation notes

- **AI model:** Claude via the official `@anthropic-ai/sdk`, using `client.beta.messages.parse()` with Zod-backed structured outputs, so responses always match the schema and are validated again on the server. Parsing runs at `effort: "low"` and editing at `"medium"`. Server-side refusal fallback (`fallbacks: "default"`) is enabled: if a safety classifier declines, the API retries on a fallback model in the same call. Set `ANTHROPIC_MODEL` to use a different model.
- **Scraper safety:** URL fetching resolves DNS and blocks private, loopback and link-local addresses on every redirect hop. It also enforces a 15 s timeout and a 4 MB cap, and ignores instructions embedded in page content (the prompt treats it as data). Fallback page text is capped at 120,000 characters.
- **Cost control:** `/api/parse-recipe` is open to anonymous users by design. Before a public launch, add rate limiting (for example Vercel Firewall rules or Upstash Ratelimit) to cap LLM spend.
- **Draft persistence:** a parsed recipe preview is kept in `localStorage`, so it survives the Google OAuth round-trip.
- **Cache Components:** Next 16 prerenders a static shell for every page. Session-dependent and database-dependent parts stream in behind `<Suspense>` boundaries with skeleton fallbacks.
