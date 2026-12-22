# SkillVault

An open-source, dark-first **Agent Skills Bookmark Manager & Multi-Skill Installer** built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **Sonner**, **Morphicons**, **Drizzle ORM**, **Neon Serverless Postgres** (with local Docker Postgres support), and **Better Auth (GitHub OAuth)**.

## Features

- **Open-Source Multi-Library Catalog:** Browse curated libraries (`vercel-labs/agent-skills`, `emilkowalski/skills`, `neondatabase/agent-skills`, `vercel-labs/agent-browser`, `anthropics/skills`, `vercel-labs/skills`) out of the box.
- **URL Bookmarking & Auto-Metadata:** Paste URLs from `skills.sh`, GitHub (`SKILL.md` frontmatter + repo avatar), or any HTTPS skill directory to extract title, description, `owner/repo`, slug, and favicon — with full manual editing.
- **GitHub OAuth Personal Vault:** Sign in with GitHub to save personal bookmarks, organize custom collections, manage tags and favorites, and store private notes in Postgres.
- **Single-Command Multi-Skill CLI Builder:** Select multiple skills from the same repository or across different repositories and generate a ready-to-copy project-level `npx skills add` command with `-y`, `-a <agent>`, and Bash/PowerShell chain options.

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment variables:

   ```bash
   cp .env.example .env.local
   ```

3. Start PostgreSQL (choose **either** Neon cloud or local Docker):
   - **Neon Serverless Postgres:** Create a database at neon.tech (or via `neon` CLI) and paste `DATABASE_URL` and `DATABASE_URL_UNPOOLED` into `.env.local`.
   - **Local Docker Postgres:** Run `docker compose up -d` inside `main/`.

4. Configure a GitHub OAuth App at <https://github.com/settings/developers>:
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/api/auth/callback/github`
   - Paste `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` plus a 32+ byte random `BETTER_AUTH_SECRET` into `.env.local`.

5. Push schema & seed curated libraries:

   ```bash
   npm run db:push
   npm run db:seed
   ```

6. Run the app:

   ```bash
   npm run dev
   ```

## Daily Catalog Sync (Vercel Cron)

`vercel.json` schedules a daily **Vercel Cron Job** at `03:00 UTC` calling `GET /api/cron/sync-skills` (no GitHub Actions required):

- Fetches fresh `trending`, `hot`, and `all-time` rankings from `skills.sh` within a bounded timeout and upserts them into Postgres (`libraries` and `library_skills`) without wiping existing entries.
- `/api/directory` automatically serves the live Postgres catalog when populated, falling back to `src/data/skills-sh-catalog.json` if the database is unconfigured or unreachable.
- Requires **`CRON_SECRET`** to be set in your Vercel project environment variables (Vercel sends it as `Authorization: Bearer <CRON_SECRET>` automatically).

You can also run a full local snapshot sync anytime with:

```bash
npm run catalog:sync
# or preview changes without writing:
node scripts/sync-skills-sh.mjs --dry-run
```
