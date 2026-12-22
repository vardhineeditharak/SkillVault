import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { checkDatabaseHealth, getDb, isDatabaseConfigured } from "./index";
import { libraries, librarySkills } from "./schema";
import {
  getAllSkillsShLibraries,
  getAllSkillsShSkills,
  isDomainSource,
} from "../lib/skills-sh-catalog";

function loadLocalEnvFiles(): void {
  const load = (
    process as NodeJS.Process & { loadEnvFile?: (path?: string) => void }
  ).loadEnvFile;
  if (typeof load !== "function") return;

  for (const filename of [".env.local", ".env"]) {
    const filePath = resolve(process.cwd(), filename);
    if (existsSync(filePath)) {
      load(filePath);
    }
  }
}

const BATCH_SIZE = 500;

export async function seedSkillsShCatalog(): Promise<{
  seededLibraries: number;
  seededSkills: number;
}> {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL must be set to seed the database.");
  }

  const db = getDb();
  const allLibraries = getAllSkillsShLibraries();
  const allSkills = getAllSkillsShSkills();

  // Wipe previous directory catalog entries before loading the fresh skills.sh snapshot.
  await db.delete(librarySkills);
  await db.delete(libraries);

  const libIdByRepo = new Map<string, string>();
  for (const lib of allLibraries) {
    libIdByRepo.set(lib.ownerRepo, lib.id);
  }

  for (let i = 0; i < allLibraries.length; i += BATCH_SIZE) {
    const chunk = allLibraries.slice(i, i + BATCH_SIZE).map((lib) => ({
      id: lib.id,
      slug: lib.slug,
      name: lib.name,
      ownerRepo: lib.ownerRepo,
      description: isDomainSource(lib.ownerRepo)
        ? `Skills hosted at ${lib.ownerRepo} on skills.sh`
        : `Skills published from ${lib.ownerRepo} on skills.sh`,
      homepageUrl: lib.homepageUrl,
      faviconUrl: lib.faviconUrl,
      category: lib.isOfficial ? "Official" : "Community",
      isOfficial: lib.isOfficial,
      installs: lib.totalInstalls,
    }));
    await db.insert(libraries).values(chunk).onConflictDoNothing();
  }

  for (let i = 0; i < allSkills.length; i += BATCH_SIZE) {
    const chunk = allSkills.slice(i, i + BATCH_SIZE).map((skill) => ({
      id: skill.id,
      libraryId: libIdByRepo.get(skill.sourceRepo) ?? `lib-${skill.librarySlug}`,
      name: skill.name,
      skillSlug: skill.skillSlug,
      sourceRepo: skill.sourceRepo,
      url: skill.url,
      description: skill.description,
      tags: skill.tags,
      faviconUrl: skill.faviconUrl,
      installs: skill.installs,
      isOfficial: skill.isOfficial,
    }));
    await db.insert(librarySkills).values(chunk).onConflictDoNothing();
  }

  return {
    seededLibraries: allLibraries.length,
    seededSkills: allSkills.length,
  };
}

// Allow running directly via `npm run db:seed`
const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts");

if (isDirectExecution) {
  loadLocalEnvFiles();
  seedSkillsShCatalog()
    .then(({ seededLibraries, seededSkills }) => {
      console.log(
        `Replaced catalog with ${seededLibraries} libraries and ${seededSkills} skills from skills.sh.`
      );
      process.exit(0);
    })
    .catch(async (err) => {
      const health = await checkDatabaseHealth().catch(() => null);
      if (health?.issue === "unreachable") {
        console.error(
          "Failed to seed skills.sh catalog: cannot reach PostgreSQL host in DATABASE_URL (DNS or network error)."
        );
      } else if (health?.issue === "schema_missing") {
        console.error(
          "Failed to seed skills.sh catalog: database tables do not exist yet. Run `npm run db:push` cleanly first."
        );
      } else {
        const detail = err instanceof Error ? err.message : "Unknown error";
        console.error("Failed to seed skills.sh catalog:", detail);
      }
      process.exit(1);
    });
}
