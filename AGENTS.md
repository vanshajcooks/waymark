# AGENTS.md

Waymark stack: Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind v4, Framer Motion, GSAP, NextAuth v5 beta, MongoDB/Mongoose 9, Zod, Vitest (`mongodb-memory-server`).

## Commands

- `npm run dev` / `npm run build` / `npm start`
- `npm run lint` (ESLint flat config)
- `npx tsc --noEmit` (strict TypeScript check)
- `npm test` (Vitest unit and MongoDB replica-set tests in `tests/*.test.ts`)
- `npm run seed` (`scripts/seed.ts`: loads `data/*.ts`, skips existing slugs, optional admin via `SEED_ADMIN_USERNAME` + `SEED_ADMIN_PASSWORD`)
- `npm run audit:urls` (read-only `scripts/audit-urls.ts`: lists non-`http(s)` URLs in DB)
- `npm run migrate:waymark` (`scripts/migrate-waymark.ts`: defaults to `--dry-run`, needs `--confirm` to write)

## Architecture Notes

- Path alias `@/*` maps to repo root. Keep client-safe constants (`RESOURCE_TYPES`, `PROPOSAL_OPERATION_LABELS`) in `lib/constants.ts`. Never import Mongoose models into `"use client"` files.
- Auth (`auth.ts`) runs on the Node runtime (`bcrypt`). Supports Credentials plus optional GitHub/Google OAuth (`allowDangerousEmailAccountLinking: false`, partial unique index on `oauthAccounts`).
- Always use DB-backed guards (`lib/auth-guards.ts`: `getAuthenticatedDbUser`, `requireAuthenticatedUser`, `requireGlobalAdmin`) and permission helpers (`lib/permissions.ts`: `canViewRoadmap`, `canModerateRoadmap`, `canManageModerators`, `canDeleteComment`). Never trust JWT role claims alone.
- `User.sessionVersion` invalidates active sessions (including older tokens without `sessionVersion`) on admin password reset. The strict username regex (`^[a-z0-9_-]{3,24}$`) runs only on sign-up and username changes so older users can still be saved.
- `Roadmap` steps and resources have stable `id` strings, `revision` counters, and `archivedAt`. Archive instead of hard-delete so `Progress.completedResources` stays valid. `step.revision` changes only when step fields change or the step is archived, not when resources change.
- `ChangeProposal` merges run inside a MongoDB transaction (`lib/proposal-transaction.ts`) using conflict checks in `lib/proposal-merge.ts`, updating `Roadmap`, `ChangeProposal`, and `ChangelogEntry` together.
- `Vote` uses a unique index on `{ userId, targetType, targetId }`. Updating roadmap or resource `upvoteCount` or `openFlagCount` uses `{ timestamps: false }` so votes and flags do not change `contentUpdatedAt` or `updatedAt`.
- `Comment` allows 1 reply level (`parentId`), plain text only (no raw HTML), `Top`/`New` sort, mod pinning (top-level), and soft delete. `ResourceFlag` and `Report` use partial unique indexes on `status: "open"`.
- `app/globals.css` defines Light (`:root`) and Dark (`[data-theme="dark"]`) CSS variables (`--wm-*`) and keeps all base resets inside `@layer base` so Tailwind v4 utilities still work.
- `middleware.ts` separates read rate limits (`120 req/min`) from auth-POST limits (`30 req/min`), alongside `authRateLimiter` and `writeRateLimiter` in server actions.
