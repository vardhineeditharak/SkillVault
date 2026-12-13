import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { checkDatabaseHealth, getDb, isDatabaseConfigured } from "./index";
import { libraries, librarySkills } from "./schema";
import { CURATED_LIBRARIES } from "../lib/curated-libraries";

function loadLocalEnvFiles(): void {
  const load = (process as NodeJS.Process & { loadEnvFile?: (path?: string) => void }).loadEnvFile;
  if (typeof load !== "function") return;

  for (const filename of [".env.local", ".env"]) {
    const filePath = resolve(process.cwd(), filename);
    if (existsSync(filePath)) {
      load(filePath);
    }
  }
}

export async function seedCuratedLibraries(): Promise<{
  seededLibraries: number;
  seededSkills: number;
}> {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL must be set to seed the database.");
  }

  const db = getDb();
  let seededLibraries = 0;
  let seededSkills = 0;

  for (const lib of CURATED_LIBRARIES) {
    await db
      .insert(libraries)
      .values({
        id: lib.id,
        slug: lib.slug,
        name: lib.name,
        ownerRepo: lib.ownerRepo,
        description: lib.description,
        homepageUrl: lib.homepageUrl,
        faviconUrl: lib.faviconUrl,
        category: lib.category,
        isOfficial: lib.isOfficial,
      })
      .onConflictDoUpdate({
        target: libraries.slug,
        set: {
          name: lib.name,
          description: lib.description,
          homepageUrl: lib.homepageUrl,
          faviconUrl: lib.faviconUrl,
          category: lib.category,
          isOfficial: lib.isOfficial,
        },
      });
    seededLibraries += 1;

    for (const skill of lib.skills) {
      await db
        .insert(librarySkills)
        .values({
          id: skill.id,
          libraryId: lib.id,
          name: skill.name,
          skillSlug: skill.skillSlug,
          sourceRepo: skill.sourceRepo,
          url: skill.url,
          description: skill.description,
          tags: skill.tags,
          faviconUrl: skill.faviconUrl,
        })
        .onConflictDoUpdate({
          target: librarySkills.id,
          set: {
            name: skill.name,
            description: skill.description,
            url: skill.url,
            tags: skill.tags,
            faviconUrl: skill.faviconUrl,
          },
        });
      seededSkills += 1;
    }
  }

  return { seededLibraries, seededSkills };
}

// Allow running directly via `npm run db:seed`
const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts");

if (isDirectExecution) {
  loadLocalEnvFiles();
  seedCuratedLibraries()
    .then(({ seededLibraries, seededSkills }) => {
      console.log(
        `Seeded ${seededLibraries} curated libraries and ${seededSkills} skills.`
      );
      process.exit(0);
    })
    .catch(async (err) => {
      const health = await checkDatabaseHealth().catch(() => null);
      if (health?.issue === "unreachable") {
        console.error(
          "Failed to seed curated libraries: cannot reach PostgreSQL host in DATABASE_URL (DNS or network error)."
        );
      } else if (health?.issue === "schema_missing") {
        console.error(
          "Failed to seed curated libraries: database tables do not exist yet. Run `npm run db:push` cleanly first."
        );
      } else {
        const detail = err instanceof Error ? err.message : "Unknown error";
        console.error("Failed to seed curated libraries:", detail);
      }
      process.exit(1);
    });
}
