import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { libraries, librarySkills } from "@/db/schema";
import type {
  CuratedSkillItem,
  DirectoryPageResult,
} from "@/lib/curated-libraries";
import {
  buildSkillsShUrl,
  buildSourceFaviconUrl,
  formatSkillName,
  querySkillsShDirectory,
  toLibrarySlug,
} from "@/lib/skills-sh-catalog";
import { SKILL_SLUG_REGEX, SOURCE_REPO_REGEX } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface SkillsShSearchItem {
  source?: string;
  skillId?: string;
  name?: string;
  installs?: number;
  isOfficial?: boolean;
}

async function queryDirectoryFromDatabase(options: {
  q: string;
  library: string;
  officialOnly: boolean;
  page: number;
  limit: number;
}): Promise<DirectoryPageResult | null> {
  if (!isDatabaseConfigured()) return null;

  try {
    const db = getDb();
    const conditions = [];

    if (options.officialOnly) {
      conditions.push(eq(librarySkills.isOfficial, true));
    }
    if (options.library && options.library !== "all") {
      conditions.push(
        or(
          eq(librarySkills.libraryId, `lib-${options.library.toLowerCase()}`),
          eq(librarySkills.sourceRepo, options.library)
        )
      );
    }
    if (options.q) {
      const terms = options.q.trim().split(/\s+/).filter(Boolean).slice(0, 8);
      for (const term of terms) {
        const escaped = term.replace(/[\\%_]/g, "\\$&");
        const pattern = `%${escaped}%`;
        conditions.push(
          or(
            ilike(librarySkills.name, pattern),
            ilike(librarySkills.skillSlug, pattern),
            ilike(librarySkills.sourceRepo, pattern)
          )
        );
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (options.page - 1) * options.limit;

    const [
      rows,
      matchedCountRows,
      totalSkillRows,
      totalLibRows,
      officialRows,
    ] = await Promise.all([
      db
        .select()
        .from(librarySkills)
        .where(whereClause)
        .orderBy(
          desc(librarySkills.installs),
          asc(librarySkills.sourceRepo),
          asc(librarySkills.skillSlug)
        )
        .limit(options.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(librarySkills)
        .where(whereClause),
      db.select({ count: sql<number>`count(*)::int` }).from(librarySkills),
      db.select({ count: sql<number>`count(*)::int` }).from(libraries),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(librarySkills)
        .where(eq(librarySkills.isOfficial, true)),
    ]);

    const totalCatalogSkills = totalSkillRows[0]?.count ?? 0;
    if (totalCatalogSkills === 0) return null;

    const skills: CuratedSkillItem[] = rows.map((row) => ({
      id: row.id,
      librarySlug: toLibrarySlug(row.sourceRepo),
      libraryName: row.sourceRepo,
      name: row.name,
      skillSlug: row.skillSlug,
      sourceRepo: row.sourceRepo,
      url: row.url,
      description: row.description,
      tags: row.tags,
      faviconUrl: row.faviconUrl ?? buildSourceFaviconUrl(row.sourceRepo),
      sourceType: "skills_sh",
      installs: row.installs,
      isOfficial: row.isOfficial,
    }));

    const total = matchedCountRows[0]?.count ?? 0;
    return {
      skills,
      total,
      page: options.page,
      limit: options.limit,
      hasMore: offset + skills.length < total,
      totalCatalogSkills,
      totalCatalogLibraries: totalLibRows[0]?.count ?? 0,
      totalOfficialSkills: officialRows[0]?.count ?? 0,
    };
  } catch {
    return null;
  }
}

async function fetchLiveSkillsShSearch(
  query: string
): Promise<CuratedSkillItem[]> {
  try {
    const params = new URLSearchParams({ q: query, limit: "100" });
    const res = await fetch(
      `https://www.skills.sh/api/search?${params.toString()}`,
      {
        headers: { "User-Agent": "SkillVault/1.0" },
        signal: AbortSignal.timeout(3000),
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { skills?: SkillsShSearchItem[] };
    if (!Array.isArray(data.skills)) return [];

    const items: CuratedSkillItem[] = [];
    for (const s of data.skills) {
      const sourceRepo = String(s.source ?? "").trim();
      const skillSlug = String(s.skillId ?? "").trim();
      if (
        !SOURCE_REPO_REGEX.test(sourceRepo) ||
        !SKILL_SLUG_REGEX.test(skillSlug)
      ) {
        continue;
      }
      const isOfficial = Boolean(s.isOfficial);
      const installs = Number.isFinite(Number(s.installs))
        ? Math.max(0, Math.floor(Number(s.installs)))
        : 0;
      const libSlug = toLibrarySlug(sourceRepo);
      items.push({
        id: `${sourceRepo}::${skillSlug}`,
        librarySlug: libSlug,
        libraryName: sourceRepo,
        name: formatSkillName(String(s.name ?? skillSlug), skillSlug),
        skillSlug,
        sourceRepo,
        url: buildSkillsShUrl(sourceRepo, skillSlug),
        description: "",
        tags: isOfficial ? ["official"] : [],
        faviconUrl: buildSourceFaviconUrl(sourceRepo),
        sourceType: "skills_sh",
        installs,
        isOfficial,
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = (searchParams.get("q") ?? "").trim();
  const library = searchParams.get("library") ?? "all";
  const officialOnly = searchParams.get("official") === "true";
  const rawPage = Number(searchParams.get("page") ?? "1");
  const rawLimit = Number(searchParams.get("limit") ?? "50");

  const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : 50;

  // Prefer Postgres catalog (kept fresh daily by /api/cron/sync-skills);
  // fall back to the bundled skills-sh-catalog.json snapshot when unavailable.
  const dbResult = await queryDirectoryFromDatabase({
    q,
    library,
    officialOnly,
    page,
    limit,
  });
  const baseResult =
    dbResult ??
    querySkillsShDirectory({
      q,
      library,
      officialOnly,
      page,
      limit,
    });

  // For searches on page 1, merge live results from the full skills.sh index
  // so long-tail skills beyond the stored catalog remain discoverable.
  if (q.length >= 2 && page === 1 && library === "all") {
    const liveItems = await fetchLiveSkillsShSearch(q);
    if (liveItems.length > 0) {
      const mergedMap = new Map<string, CuratedSkillItem>();
      for (const item of baseResult.skills) {
        mergedMap.set(item.id, item);
      }
      for (const item of liveItems) {
        if (officialOnly && !item.isOfficial) continue;
        const existing = mergedMap.get(item.id);
        if (!existing || item.installs > existing.installs) {
          mergedMap.set(item.id, item);
        }
      }

      const merged = Array.from(mergedMap.values()).sort(
        (a, b) =>
          b.installs - a.installs ||
          a.sourceRepo.localeCompare(b.sourceRepo) ||
          a.skillSlug.localeCompare(b.skillSlug)
      );

      return NextResponse.json(
        {
          ...baseResult,
          skills: merged.slice(0, limit),
          total: Math.max(baseResult.total, merged.length),
          hasMore: baseResult.hasMore || merged.length > limit,
        },
        {
          headers: {
            "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
          },
        }
      );
    }
  }

  return NextResponse.json(baseResult, {
    headers: {
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
    },
  });
}
