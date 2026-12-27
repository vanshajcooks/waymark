# Waymark

Waymark is an open-source learning roadmap web app built with Next.js and MongoDB.

Anyone can browse roadmaps without an account. Signed-in users can track progress, upvote roadmaps and resources, comment on steps, flag broken links, create new roadmaps, and submit change proposals. Each roadmap has an owner and moderators who review proposals and merge updates into the roadmap and changelog.

## How It Works

```text
Browse publicly -> Sign up -> Propose a change -> Moderator approves -> Roadmap and changelog update
```

## Screenshots

### Directory (Light and Dark Mode)

| Light Mode | Dark Mode |
| --- | --- |
| ![Directory Light](docs/screenshots/directory-light.png) | ![Directory Dark](docs/screenshots/directory-dark.png) |

### Roadmap View (Light and Dark Mode)

| Light Mode | Dark Mode |
| --- | --- |
| ![Roadmap Light](docs/screenshots/roadmap-detail-light.png) | ![Roadmap Dark](docs/screenshots/roadmap-detail-dark.png) |

### Change Proposals, Sign In, and Mobile View

| Change Proposals | Sign In |
| --- | --- |
| ![Proposals](docs/screenshots/proposals-dark.png) | ![Sign In](docs/screenshots/login-dark.png) |

<p align="center">
  <img src="docs/screenshots/mobile-dark.png" alt="Mobile Directory Dark Mode" width="320" />
</p>

## Features

- **Public browsing and progress tracking:** Anyone can read roadmaps, comments, proposals, and changelogs. Signed-in users can check off resources as they learn.
- **Light and Dark themes:** Toggle between Light and Dark mode from the top bar. Your choice is saved in `localStorage`.
- **Accounts and public profiles:** Username and password sign-up plus optional GitHub and Google sign-in via NextAuth v5. Every user gets a public profile at `/u/[username]`.
- **Roadmap owners and moderators:** Any signed-in user can create a roadmap (it starts as a draft), edit steps and resources, publish it, and add co-moderators.
- **Archive instead of hard delete:** Steps and resources are archived instead of removed so learners keep their saved progress.
- **Change proposals and changelog:** Users can propose adding, editing, archiving, or reordering steps and resources. Approved proposals merge inside a MongoDB transaction and write a new changelog entry.
- **Comments, votes, flags, and reports:** One-level reply comments with Top/New sorting and mod pinning, resource and roadmap upvotes, broken/outdated link flags for moderators, and spam reports for admins.
- **Search and filtering:** Search by title, description, category, or tag, and sort by Recently Updated or Popular.

## Tech Stack

- Next.js 16 (App Router), React 19, TypeScript (strict)
- Tailwind CSS v4, Framer Motion, GSAP (`ScrollTrigger`), WebGL shader background
- NextAuth v5 beta (Credentials, GitHub, Google)
- MongoDB and Mongoose 9
- Zod for input validation
- Vitest and `mongodb-memory-server` for unit and integration tests

## Project Structure

- `app/` - App Router pages (`roadmaps`, `u/[username]`, `login`, `register`, `admin`)
- `actions/` - Server actions with DB-backed auth and permission checks
- `components/` - UI components, theme toggle, motion helpers, forms, and comments
- `lib/` - DB connection, auth guards, permissions, validation, proposal merge logic, rate limiting
- `models/` - Mongoose schemas (`User`, `Roadmap`, `Progress`, `ChangeProposal`, `ChangelogEntry`, `Vote`, `Comment`, `ResourceFlag`, `Report`)
- `data/` - Starter roadmaps used by the seed script
- `scripts/` - Seed, URL audit, and migration scripts
- `tests/` - Unit and MongoDB replica-set integration tests

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file:

   ```bash
   cp .env.example .env.local
   ```

   Set `MONGODB_URI` and `AUTH_SECRET` (you can generate a secret with `npx auth secret`).

   Note on MongoDB transactions: Merging change proposals uses MongoDB transactions, which need a replica set. MongoDB Atlas supports this by default. For local MongoDB, start `mongod --replSet rs0`, run `mongosh --eval "rs.initiate()"` once, and add `?replicaSet=rs0` to `MONGODB_URI`.

3. Seed the starter roadmaps:

   ```bash
   npm run seed
   ```

   To also create an admin user during seeding:

   ```bash
   SEED_ADMIN_USERNAME=admin SEED_ADMIN_PASSWORD=your-strong-password npm run seed
   ```

4. Start the dev server:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000 in your browser.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start local dev server |
| `npm run build` | Build for production |
| `npm start` | Run production server |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Run TypeScript type check |
| `npm test` | Run Vitest unit and replica-set tests |
| `npm run seed` | Seed starter roadmaps (skips existing slugs) |
| `npm run audit:urls` | Scan DB for non-`http(s)` resource links |
| `npm run migrate:waymark` | Migration dry-run (pass `-- --confirm` to write) |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## License

MIT. See [LICENSE](LICENSE).
