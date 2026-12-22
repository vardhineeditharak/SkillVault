import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { libraries, librarySkills } from "@/db/schema";
import {
  buildLibraryHomepageUrl,
  buildSkillsShUrl,
  buildSourceFaviconUrl,
  formatSkillName,
  isDomainSource,
  toLibrarySlug,
} from "./skills-sh-catalog";
import { SKILL_SLUG_REGEX, SOURCE_REPO_REGEX } from "./validation";

const USER_AGENT =
  "SkillVault/1.0 (https://github.com/vardhineeditharak/SkillVault)";
const UPSERT_BATCH_SIZE = 250;

interface RawSkillsShItem {
  source?: string;
  skillId?: string;
  name?: string;
  installs?: number;
  isOfficial?: boolean;
}

export interface SyncSkillsResult {
  fetchedViews: Record<string, number>;
  upsertedLibraries: number;
  upsertedSkills: number;
  durationMs: number;
  syncedAt: string;
}

async function fetchPage(
  view: string,
  page: number,
  deadlineMs: number
): Promise<{ skills: RawSkillsShItem[]; hasMore: boolean } | null> {
  const remaining = deadlineMs - Date.now();
  if (remaining <= 1_500) return null;

  const timeoutMs = Math.min(8_000, remaining - 500);
  const res = await fetch(`https://www.skills.sh/api/skills/${view}/${page}`, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });

  if (res.status === 429 || res.status >= 500) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`skills.sh ${view}/${page} returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    skills?: RawSkillsShItem[];
    hasMore?: boolean;
  };
  return {
    skills: Array.isArray(data?.skills) ? data.skills : [],
    hasMore: Boolean(data?.hasMore),
  };
}

/**
 * Fetches fresh skill rankings from skills.sh (`all-time`, `trending`, `hot`)
 * within a bounded time budget and upserts them into Postgres without wiping
 * existing catalog rows.
 */
export async function syncSkillsShToDatabase(options?: {
  maxPagesPerView?: number;
  fetchBudgetMs?: number;
}): Promise<SyncSkillsResult> {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL must be configured to sync skills.");
  }

  const startedAt = Date.now();
  const maxPagesPerView = Math.max(1, Math.min(50, options?.maxPagesPerView ?? 8));
  const fetchBudgetMs = Math.max(5_000, Math.min(45_000, options?.fetchBudgetMs ?? 30_000));
  const deadlineMs = startedAt + fetchBudgetMs;

  const views = ["trending", "hot", "all-time"] as const;
  const fetchedViews: Record<string, number> = {};

  const skillMap = new Map<
    string,
    {
      id: string;
      libraryId: string;
      librarySlug: string;
      name: string;
      skillSlug: string;
      sourceRepo: string;
      url: string;
      description: string;
      tags: string[];
      faviconUrl: string;
      installs: number;
      isOfficial: boolean;
    }
  >();

  for (const view of views) {
    fetchedViews[view] = 0;
    for (let page = 0; page < maxPagesPerView; page += 1) {
      if (Date.now() >= deadlineMs) break;
      try {
        const result = await fetchPage(view, page, deadlineMs);
        if (!result) break;

        fetchedViews[view] += result.skills.length;
        for (const item of result.skills) {
          const sourceRepo = String(item?.source ?? "").trim();
          const skillSlug = String(item?.skillId ?? "").trim();
          if (
            !SOURCE_REPO_REGEX.test(sourceRepo) ||
            !SKILL_SLUG_REGEX.test(skillSlug)
          ) {
            continue;
          }

          const key = `${sourceRepo}::${skillSlug}`;
          const installs = Number.isFinite(Number(item?.installs))
            ? Math.max(0, Math.floor(Number(item.installs)))
            : 0;
          const isOfficial = Boolean(item?.isOfficial);
          const displayName = formatSkillName(
            String(item?.name ?? skillSlug),
            skillSlug
          );
          const libSlug = toLibrarySlug(sourceRepo);

          const existing = skillMap.get(key);
          if (!existing) {
            skillMap.set(key, {
              id: key,
              libraryId: `lib-${libSlug}`,
              librarySlug: libSlug,
              name: displayName,
              skillSlug,
              sourceRepo,
              url: buildSkillsShUrl(sourceRepo, skillSlug),
              description: "",
              tags: isOfficial ? ["official"] : [],
              faviconUrl: buildSourceFaviconUrl(sourceRepo),
              installs,
              isOfficial,
            });
          } else {
            if (installs > existing.installs) existing.installs = installs;
            if (isOfficial && !existing.isOfficial) {
              existing.isOfficial = true;
              existing.tags = ["official"];
            }
          }
        }

        if (!result.hasMore) break;
      } catch {
        break;
      }
    }
  }

  const allSkills = Array.from(skillMap.values());
  if (allSkills.length === 0) {
    throw new Error("Could not fetch any valid skills from skills.sh.");
  }

  const libMap = new Map<
    string,
    {
      id: string;
      slug: string;
      name: string;
      ownerRepo: string;
      description: string;
      homepageUrl: string;
      faviconUrl: string;
      category: string;
      isOfficial: boolean;
      installs: number;
    }
  >();

  for (const skill of allSkills) {
    const existing = libMap.get(skill.sourceRepo);
    if (!existing) {
      libMap.set(skill.sourceRepo, {
        id: skill.libraryId,
        slug: skill.librarySlug,
        name: skill.sourceRepo,
        ownerRepo: skill.sourceRepo,
        description: isDomainSource(skill.sourceRepo)
          ? `Skills hosted at ${skill.sourceRepo} on skills.sh`
          : `Skills published from ${skill.sourceRepo} on skills.sh`,
        homepageUrl: buildLibraryHomepageUrl(skill.sourceRepo),
        faviconUrl: skill.faviconUrl,
        category: skill.isOfficial ? "Official" : "Community",
        isOfficial: skill.isOfficial,
        installs: skill.installs,
      });
    } else {
      existing.installs += skill.installs;
      if (skill.isOfficial) {
        existing.isOfficial = true;
        existing.category = "Official";
      }
    }
  }

  const allLibraries = Array.from(libMap.values());
  const db = getDb();

  for (let i = 0; i < allLibraries.length; i += UPSERT_BATCH_SIZE) {
    const chunk = allLibraries.slice(i, i + UPSERT_BATCH_SIZE);
    await db
      .insert(libraries)
      .values(chunk)
      .onConflictDoUpdate({
        target: libraries.id,
        set: {
          isOfficial: sql`${libraries.isOfficial} OR excluded.is_official`,
          category: sql`CASE WHEN ${libraries.isOfficial} OR excluded.is_official THEN 'Official' ELSE ${libraries.category} END`,
          installs: sql`GREATEST(${libraries.installs}, excluded.installs)`,
        },
      });
  }

  for (let i = 0; i < allSkills.length; i += UPSERT_BATCH_SIZE) {
    const chunk = allSkills.slice(i, i + UPSERT_BATCH_SIZE).map((s) => ({
      id: s.id,
      libraryId: s.libraryId,
      name: s.name,
      skillSlug: s.skillSlug,
      sourceRepo: s.sourceRepo,
      url: s.url,
      description: s.description,
      tags: s.tags,
      faviconUrl: s.faviconUrl,
      installs: s.installs,
      isOfficial: s.isOfficial,
    }));
    await db
      .insert(librarySkills)
      .values(chunk)
      .onConflictDoUpdate({
        target: librarySkills.id,
        set: {
          name: sql`excluded.name`,
          url: sql`excluded.url`,
          faviconUrl: sql`excluded.favicon_url`,
          installs: sql`GREATEST(${librarySkills.installs}, excluded.installs)`,
          isOfficial: sql`${librarySkills.isOfficial} OR excluded.is_official`,
          tags: sql`CASE WHEN ${librarySkills.isOfficial} OR excluded.is_official THEN ARRAY['official']::text[] ELSE ${librarySkills.tags} END`,
        },
      });
  }

  return {
    fetchedViews,
    upsertedLibraries: allLibraries.length,
    upsertedSkills: allSkills.length,
    durationMs: Date.now() - startedAt,
    syncedAt: new Date().toISOString(),
  };
}
