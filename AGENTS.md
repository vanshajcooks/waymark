# AGENTS.md

Next.js 16 (App Router) + TypeScript (strict) + Tailwind v4 + NextAuth v5 beta + MongoDB/Mongoose. No test framework exists.

## Commands

- `npm run dev` / `npm run build` / `npm start`
- `npm run lint` (ESLint flat config); `npx tsc --noEmit` for typechecking (no script)
- Seed roadmaps: `npm run seed:roadmaps` (runs `scripts/seed-roadmaps.ts`, loads `data/*-roadmap.ts` via `.env.local`'s `MONGODB_URI`)
- Seed users: `npm run seed:user` (runs `scripts/usermake.ts`). `scripts/seed.ts`, `scripts/useradmin.ts`, and `scripts/usermaking.ts` are stale/broken (wrong schema or duplicate).
- Seed scripts call `process.exit(0)` and load `.env.local` explicitly via `dotenv`.

## Architecture & gotchas

- Path alias `@/*` -> repo root; many files use relative imports instead.
- Auth (`auth.ts`) is pinned to Node runtime because `bcrypt` cannot run on Edge. Login uses lowercase `username` + password; `User.password` has `select: false` (`models/User.ts`).
- Authorization is enforced in two places: `app/(admin)/admin/layout.tsx` redirects non-admins, and every server action in `actions/admin-roadmaps.ts` re-checks `session.user.role === "admin"`. Keep both checks.
- `actions/register.ts` targets an `email` field that does not exist on the `User` schema; treat it as dead code unless updating the schema.
- `models/Roadmap.ts` embeds steps and resources as subdocuments (`resources: [{ title, url, type: "article" | "video" | "tool" }]`). `models/Resource.ts` is a separate legacy collection unused by roadmaps.
- `models/Progress.ts` stores `completedResources` as string IDs of embedded resource `_id`s, unique per `(userId, roadmapId)`. Toggling is done optimistically in `components/roadmap/ProgressTimeline.client.tsx` via `actions/progress.ts`.
- Route groups: `app/(auth)/login`, `app/(app)/roadmaps/[slug]`, `app/(admin)/admin`. `/` redirects to `/login` or `/roadmaps` based on session.
- `middleware.ts` applies an in-memory per-IP rate limit (30 req/min) to `/api/auth/*` and `/roadmaps/*`. Rate-limit state resets on server restart / is per-instance.
- `app/api/test-db` and `app/api/test-models` are dev diagnostics, not part of app flow.
- `types/next-auth.d.ts` augments session/JWT with `id`, `username`, `role`; update it if auth token fields change.
