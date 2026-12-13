import { desc, eq, inArray } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  collections,
  collectionSkills,
  libraries,
  librarySkills,
  skills,
} from "@/db/schema";
import {
  CURATED_LIBRARIES,
  type CuratedLibrary,
} from "@/lib/curated-libraries";

export interface VaultSkill {
  id: string;
  url: string;
  name: string;
  description: string;
  sourceRepo: string;
  skillSlug: string;
  sourceType: "skills_sh" | "github" | "directory";
  faviconUrl: string | null;
  tags: string[];
  isFavorite: boolean;
  notes: string;
  collectionIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface VaultCollection {
  id: string;
  name: string;
  description: string;
  color: string;
  skillCount: number;
  createdAt: string;
}

export async function getCuratedLibrariesCatalog(): Promise<CuratedLibrary[]> {
  if (!isDatabaseConfigured()) {
    return CURATED_LIBRARIES;
  }

  try {
    const db = getDb();
    const libRows = await db.select().from(libraries);
    if (libRows.length === 0) {
      return CURATED_LIBRARIES;
    }

    const skillRows = await db.select().from(librarySkills);
    const byLib = new Map<string, typeof skillRows>();
    for (const row of skillRows) {
      const list = byLib.get(row.libraryId) ?? [];
      list.push(row);
      byLib.set(row.libraryId, list);
    }

    return libRows.map((lib) => ({
      id: lib.id,
      slug: lib.slug,
      name: lib.name,
      ownerRepo: lib.ownerRepo,
      description: lib.description,
      homepageUrl: lib.homepageUrl,
      faviconUrl:
        lib.faviconUrl ??
        `https://github.com/${encodeURIComponent(lib.ownerRepo.split("/")[0] || "github")}.png?size=64`,
      category: lib.category,
      isOfficial: lib.isOfficial,
      skills: (byLib.get(lib.id) ?? []).map((s) => ({
        id: s.id,
        librarySlug: lib.slug,
        libraryName: lib.name,
        name: s.name,
        skillSlug: s.skillSlug,
        sourceRepo: s.sourceRepo,
        url: s.url,
        description: s.description,
        tags: s.tags ?? [],
        faviconUrl:
          s.faviconUrl ??
          lib.faviconUrl ??
          "https://github.com/github.png?size=64",
        sourceType: s.url.includes("skills.sh") ? "skills_sh" : "github",
      })),
    }));
  } catch {
    return CURATED_LIBRARIES;
  }
}

export async function getUserVaultData(userId: string): Promise<{
  skills: VaultSkill[];
  collections: VaultCollection[];
}> {
  if (!isDatabaseConfigured()) {
    return { skills: [], collections: [] };
  }

  const db = getDb();
  const [skillRows, collectionRows] = await Promise.all([
    db
      .select()
      .from(skills)
      .where(eq(skills.userId, userId))
      .orderBy(desc(skills.createdAt)),
    db
      .select()
      .from(collections)
      .where(eq(collections.userId, userId))
      .orderBy(collections.name),
  ]);

  const skillIds = skillRows.map((s) => s.id);
  const memberships =
    skillIds.length > 0
      ? await db
          .select()
          .from(collectionSkills)
          .where(inArray(collectionSkills.skillId, skillIds))
      : [];

  const collectionsBySkill = new Map<string, string[]>();
  const countByCollection = new Map<string, number>();

  for (const m of memberships) {
    const list = collectionsBySkill.get(m.skillId) ?? [];
    list.push(m.collectionId);
    collectionsBySkill.set(m.skillId, list);
    countByCollection.set(
      m.collectionId,
      (countByCollection.get(m.collectionId) ?? 0) + 1
    );
  }

  return {
    skills: skillRows.map((row) => ({
      id: row.id,
      url: row.url,
      name: row.name,
      description: row.description,
      sourceRepo: row.sourceRepo,
      skillSlug: row.skillSlug,
      sourceType:
        row.sourceType === "skills_sh" || row.sourceType === "github"
          ? row.sourceType
          : "directory",
      faviconUrl: row.faviconUrl,
      tags: row.tags ?? [],
      isFavorite: row.isFavorite,
      notes: row.notes,
      collectionIds: collectionsBySkill.get(row.id) ?? [],
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    collections: collectionRows.map((col) => ({
      id: col.id,
      name: col.name,
      description: col.description,
      color: col.color,
      skillCount: countByCollection.get(col.id) ?? 0,
      createdAt: col.createdAt.toISOString(),
    })),
  };
}
