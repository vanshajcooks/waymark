# Contributing to Waymark

Thanks for helping out with Waymark.

## Setup

1. Fork this repo and clone your fork.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and point `MONGODB_URI` to a local or test MongoDB replica set. Never use a production database for testing.
4. Run `npm run seed` to load the starter roadmaps.
5. Run `npm run dev` to start the app locally.

## Checks Before Opening a PR

Run these commands and make sure all four pass:

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Rules to Follow

- **Check auth in the database:** Always verify login, `sessionVersion`, and permissions against MongoDB (`lib/auth-guards.ts` and `lib/permissions.ts`) inside every server action, API route, and protected page. Do not rely on JWT claims alone.
- **Validate all input:** Use Zod schemas in `lib/validation.ts`. Only allow `http://` and `https://` links for resources. Never render raw user HTML.
- **Archive instead of delete:** Archive roadmaps, steps, and resources (`status: "archived"` or `archivedAt`) so learner progress stays intact.
- **Keep proposal merges atomic:** Put proposal merge changes in `lib/proposal-merge.ts` and `lib/proposal-transaction.ts`, and add tests for any new operation.
- **Keep vote timestamps clean:** Pass `{ timestamps: false }` when updating vote or flag counts on `Roadmap` so voting does not change "Recently Updated" order.
- **Theme support:** Use the CSS variables in `app/globals.css` (`--wm-*` and `.wm-*`) so new UI works in both Light and Dark mode.
- **No secrets in git:** Never commit `.env*` files, API keys, or hardcoded passwords.

## Pull Requests

1. Keep each PR focused on one change or bug fix.
2. Add or update tests in `tests/` when changing logic.
3. Fill out the PR template with a short summary and steps to test it.
