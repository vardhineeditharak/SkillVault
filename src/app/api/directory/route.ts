import { NextRequest, NextResponse } from "next/server";
import type { CuratedSkillItem } from "@/lib/curated-libraries";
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

  const localResult = querySkillsShDirectory({
    q,
    library,
    officialOnly,
    page,
    limit,
  });

  // For searches on page 1, merge live results from the full skills.sh index
  // so long-tail skills beyond the 21,647-skill local snapshot remain discoverable.
  if (q.length >= 2 && page === 1 && library === "all") {
    const liveItems = await fetchLiveSkillsShSearch(q);
    if (liveItems.length > 0) {
      const mergedMap = new Map<string, CuratedSkillItem>();
      for (const item of localResult.skills) {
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
          ...localResult,
          skills: merged.slice(0, limit),
          total: Math.max(localResult.total, merged.length),
          hasMore: localResult.hasMore || merged.length > limit,
        },
        {
          headers: {
            "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
          },
        }
      );
    }
  }

  return NextResponse.json(localResult, {
    headers: {
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
    },
  });
}
