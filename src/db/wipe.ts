import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { getDb, isDatabaseConfigured } from "./index";
import {
  collections,
  collectionSkills,
  libraries,
  librarySkills,
  skills,
} from "./schema";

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

export async function wipeDatabaseData(): Promise<void> {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL must be set to wipe the database.");
  }

  const db = getDb();
  await db.delete(collectionSkills);
  await db.delete(collections);
  await db.delete(skills);
  await db.delete(librarySkills);
  await db.delete(libraries);
}

const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("wipe.ts");

if (isDirectExecution) {
  loadLocalEnvFiles();
  wipeDatabaseData()
    .then(() => {
      console.log(
        "Wiped libraries, library_skills, skills, collections, and collection_skills."
      );
      process.exit(0);
    })
    .catch((err) => {
      const detail = err instanceof Error ? err.message : "Unknown error";
      console.error("Failed to wipe database data:", detail);
      process.exit(1);
    });
}
