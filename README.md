<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/logo-light.svg" />
    <img alt="SkillVault logo" src="./public/logo-dark.svg" width="96" />
  </picture>

  <h1>SkillVault</h1>

  <p>
    An open-source <strong>Agent Skills Directory, Bookmark Manager, and Project-Level Multi-Skill Installer</strong> inspired by Vercel's <code>skills.sh</code>.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/React-19-0a0a0a?style=flat-square&logo=react&logoColor=61dafb" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-6-0a0a0a?style=flat-square&logo=typescript&logoColor=3178c6" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-0a0a0a?style=flat-square&logo=tailwindcss&logoColor=38bdf8" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/Drizzle_ORM-0a0a0a?style=flat-square&logo=drizzle&logoColor=c5f74f" alt="Drizzle ORM" />
    <img src="https://img.shields.io/badge/Neon-Postgres-0a0a0a?style=flat-square&logo=postgresql&logoColor=00e599" alt="Neon Postgres" />
    <img src="https://img.shields.io/badge/Better_Auth-GitHub_OAuth-0a0a0a?style=flat-square&logo=github&logoColor=white" alt="Better Auth GitHub OAuth" />
    <img src="https://img.shields.io/badge/Vercel-Cron-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel Cron" />
    <img src="https://img.shields.io/badge/Vitest-0a0a0a?style=flat-square&logo=vitest&logoColor=6e9f18" alt="Vitest" />
    <img src="https://img.shields.io/badge/License-MIT-0a0a0a?style=flat-square" alt="MIT License" />
  </p>
</div>

Browse **21,647+** AI agent skills across **2,348+** repositories sorted by popularity, search the full `skills.sh` index live, bookmark favorites into personal collections synced with PostgreSQL via GitHub OAuth, and combine skills from one or many repositories into a single copy-ready project-level `npx skills add` command.

---

## Features

- **`skills.sh` Leaderboard Directory** — Browse **21,647** validated skills across **2,348** repositories ordered by install count (`all-time`, `trending`, and `hot`), with verified official badges (`1,346` official skills), repository filters, and live hybrid search against `https://www.skills.sh/api/search`.
- **URL Bookmarking & Auto-Metadata** — Paste any HTTPS URL from `skills.sh`, GitHub (`SKILL.md` frontmatter + repo avatar), or another skill directory to auto-extract its name, description, `owner/repo`, slug, and favicon, with full manual editing.
- **GitHub OAuth Personal Vault** — Sign in with GitHub (via Better Auth) to save personal bookmarks, organize custom collections, manage tags, mark favorites, and keep private notes in PostgreSQL.
- **Project-Level Multi-Skill CLI Builder** — Select multiple skills across the same or different repositories and generate a single project-scoped `npx skills add` command (with `-y`, `-a <agent>`, and Bash/PowerShell chaining). Global `-g` installs are intentionally disabled.
- **Automated Daily Sync (Vercel Cron)** — Includes a scheduled Vercel Cron endpoint (`GET /api/cron/sync-skills`) running daily at `03:00 UTC` to upsert fresh rankings from `skills.sh` into Neon/PostgreSQL without wiping existing data. When no database is configured, the app seamlessly serves the bundled catalog snapshot.
- **High-Contrast Minimal UI** — Pure black `#000000` canvas, hairline dividers, `tabular-nums` install counts, Geist typography, Morphicons, Sonner toasts, and responsive mobile drawer navigation.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling & UI | Tailwind CSS v4, Radix UI / shadcn/ui, Morphicons, Lucide, Sonner |
| Auth | Better Auth with GitHub OAuth |
| Database | PostgreSQL (Neon Serverless or local Docker) + Drizzle ORM |
| Sync & Validation | Vercel Cron Jobs, Zod, Cheerio |
| Testing | Vitest, ESLint, TypeScript (`tsc --noEmit`) |

---

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   ```bash
   cp .env.example .env.local
   ```

3. **Set up PostgreSQL** (choose Neon cloud or local Docker)
   - **Neon Serverless Postgres:** Create a database at [neon.tech](https://neon.tech) and set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` in `.env.local`.
   - **Local Docker Postgres:** Run `docker compose up -d` inside `main/`.

4. **Configure GitHub OAuth** at <https://github.com/settings/developers>
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/api/auth/callback/github`
   - Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and a random 32+ byte `BETTER_AUTH_SECRET` in `.env.local`.

5. **Push the schema and seed the catalog**

   ```bash
   npm run db:push
   npm run db:seed
   ```

6. **Start the dev server**

   ```bash
   npm run dev
   ```

> **Read-only fallback:** Even without `DATABASE_URL` or GitHub OAuth configured, you can still browse, search, filter, and build multi-skill CLI commands using the bundled `src/data/skills-sh-catalog.json` snapshot.

---

## Automated Daily Catalog Sync (Vercel Cron)

[vercel.json](vercel.json) schedules a daily **Vercel Cron Job** at `03:00 UTC` calling `GET /api/cron/sync-skills` (works on the free Hobby plan):

1. Set **`CRON_SECRET`** in **Vercel → Project Settings → Environment Variables** (generate one with):

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. Ensure **`DATABASE_URL`** is set in Vercel and your schema is pushed (`npm run db:push`).
3. Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` when triggering the daily sync. The endpoint validates the token with `timingSafeEqual`, fetches fresh `trending`, `hot`, and `all-time` rankings from `skills.sh`, and upserts them into Postgres.
4. `GET /api/directory` reads from Postgres first when populated, falling back to `src/data/skills-sh-catalog.json` if the DB is empty or unreachable.

To refresh the local JSON snapshot manually anytime:

```bash
npm run catalog:sync
# or preview changes without writing:
node scripts/sync-skills-sh.mjs --dry-run
```

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js dev server (`127.0.0.1:3000`) |
| `npm run build` | Build production bundle (`next build --webpack`) |
| `npm run start` | Start production server |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests |
| `npm run db:push` | Push Drizzle schema to PostgreSQL |
| `npm run db:wipe` | Wipe catalog tables |
| `npm run db:seed` | Replace Postgres catalog with `skills-sh-catalog.json` |
| `npm run catalog:sync` | Fetch fresh `skills.sh` data into `src/data/skills-sh-catalog.json` |

---

## Project Structure

```text
main/
├── public/
│   ├── logo-dark.svg             # SkillVault mark for dark backgrounds
│   └── logo-light.svg            # SkillVault mark for light backgrounds
├── scripts/
│   └── sync-skills-sh.mjs        # Full local catalog sync CLI script
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...all]/    # Better Auth (GitHub OAuth) handler
│   │   │   ├── collections/      # User collection CRUD endpoints
│   │   │   ├── cron/sync-skills/ # Daily Vercel Cron sync endpoint
│   │   │   ├── directory/        # Paginated catalog + live skills.sh search
│   │   │   ├── metadata/         # URL metadata extractor
│   │   │   └── skills/           # User bookmark CRUD endpoints
│   │   ├── login/                # GitHub sign-in page
│   │   ├── globals.css           # Pure black Vercel-style theme tokens
│   │   ├── layout.tsx            # Root layout, fonts, Sonner toaster
│   │   └── page.tsx              # Main directory & vault shell
│   ├── components/               # UI shell, skill row/card, CLI dock, dialogs
│   ├── data/
│   │   └── skills-sh-catalog.json # Bundled skills.sh fallback snapshot
│   ├── db/                       # Drizzle schema, connection, wipe & seed
│   └── lib/                      # Auth, CLI builder, catalog & sync helpers
└── vercel.json                   # Next.js framework & daily cron schedule
```

---

## License

MIT
