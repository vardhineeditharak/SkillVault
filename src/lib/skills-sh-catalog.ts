import rawCatalog from "@/data/skills-sh-catalog.json";
import type {
  CuratedLibrary,
  CuratedSkillItem,
  DirectoryPageResult,
  DirectoryQueryOptions,
  LibrarySummary,
} from "./curated-libraries";

type SkillTuple = [
  sourceRepo: string,
  skillSlug: string,
  name: string,
  installs: number,
  isOfficial: number,
];

interface RawSkillsShCatalog {
  generatedAt: string;
  totalSkills: number;
  skills: SkillTuple[];
}

export function isDomainSource(sourceRepo: string): boolean {
  return !sourceRepo.includes("/");
}

export function toLibrarySlug(sourceRepo: string): string {
  return sourceRepo.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
}

export function buildSkillsShUrl(sourceRepo: string, skillSlug: string): string {
  if (isDomainSource(sourceRepo)) {
    return `https://skills.sh/site/${sourceRepo.toLowerCase()}/${skillSlug.toLowerCase()}`;
  }
  return `https://skills.sh/${sourceRepo}/${skillSlug}`;
}

export function buildLibraryHomepageUrl(sourceRepo: string): string {
  if (isDomainSource(sourceRepo)) {
    return `https://${sourceRepo}`;
  }
  return `https://skills.sh/${sourceRepo}`;
}

export function buildSourceFaviconUrl(sourceRepo: string): string {
  if (isDomainSource(sourceRepo)) {
    return `https://${sourceRepo}/favicon.ico`;
  }
  const owner = sourceRepo.split("/")[0] || "github";
  return `https://github.com/${encodeURIComponent(owner)}.png?size=64`;
}

export function formatSkillName(name: string, skillSlug: string): string {
  const cleaned = (name || skillSlug).trim();
  if (!cleaned) return skillSlug;
  if (cleaned === cleaned.toLowerCase() && /[-_:]/.test(cleaned)) {
    return cleaned
      .replace(/::/g, " / ")
      .replace(/[:_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return cleaned;
}

export function formatInstalls(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return "0";
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1)}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1)}K`;
  }
  return String(Math.floor(count));
}

interface IndexedSkill extends CuratedSkillItem {
  searchText: string;
}

let cachedIndex: {
  generatedAt: string;
  skills: IndexedSkill[];
  libraries: LibrarySummary[];
  totalOfficialSkills: number;
} | null = null;

function ensureCatalogIndex() {
  if (cachedIndex) return cachedIndex;

  const data = rawCatalog as RawSkillsShCatalog;
  const libMap = new Map<string, LibrarySummary>();
  const skills: IndexedSkill[] = [];
  let totalOfficialSkills = 0;

  for (const tuple of data.skills) {
    const [sourceRepo, skillSlug, rawName, installs, officialFlag] = tuple;
    const isOfficial = officialFlag === 1;
    if (isOfficial) totalOfficialSkills += 1;

    const libSlug = toLibrarySlug(sourceRepo);
    const displayName = formatSkillName(rawName, skillSlug);
    const faviconUrl = buildSourceFaviconUrl(sourceRepo);
    const tags = isOfficial ? ["official"] : [];

    let lib = libMap.get(sourceRepo);
    if (!lib) {
      lib = {
        id: `lib-${libSlug}`,
        slug: libSlug,
        name: sourceRepo,
        ownerRepo: sourceRepo,
        homepageUrl: buildLibraryHomepageUrl(sourceRepo),
        faviconUrl,
        isOfficial,
        skillCount: 0,
        totalInstalls: 0,
      };
      libMap.set(sourceRepo, lib);
    }
    lib.skillCount += 1;
    lib.totalInstalls += installs;
    if (isOfficial) lib.isOfficial = true;

    skills.push({
      id: `${sourceRepo}::${skillSlug}`,
      librarySlug: libSlug,
      libraryName: sourceRepo,
      name: displayName,
      skillSlug,
      sourceRepo,
      url: buildSkillsShUrl(sourceRepo, skillSlug),
      description: "",
      tags,
      faviconUrl,
      sourceType: "skills_sh",
      installs,
      isOfficial,
      searchText: `${displayName} ${skillSlug} ${sourceRepo}`.toLowerCase(),
    });
  }

  const libraries = Array.from(libMap.values()).sort(
    (a, b) =>
      b.totalInstalls - a.totalInstalls ||
      b.skillCount - a.skillCount ||
      a.ownerRepo.localeCompare(b.ownerRepo)
  );

  cachedIndex = {
    generatedAt: data.generatedAt,
    skills,
    libraries,
    totalOfficialSkills,
  };
  return cachedIndex;
}

export function getAllSkillsShSkills(): CuratedSkillItem[] {
  return ensureCatalogIndex().skills;
}

export function getAllSkillsShLibraries(): LibrarySummary[] {
  return ensureCatalogIndex().libraries;
}

export function getTopSkillsShLibraries(limit = 30): LibrarySummary[] {
  return ensureCatalogIndex().libraries.slice(0, limit);
}

export function getCuratedLibrariesPreview(
  libraryLimit = 30,
  skillLimitPerQuery = 50
): CuratedLibrary[] {
  const index = ensureCatalogIndex();
  const skillsByLib = new Map<string, CuratedSkillItem[]>();
  for (const s of index.skills) {
    const list = skillsByLib.get(s.sourceRepo);
    if (!list) {
      skillsByLib.set(s.sourceRepo, [s]);
    } else if (list.length < skillLimitPerQuery) {
      list.push(s);
    }
  }

  return index.libraries.slice(0, libraryLimit).map((lib) => ({
    ...lib,
    description: isDomainSource(lib.ownerRepo)
      ? `Skills hosted at ${lib.ownerRepo} on skills.sh`
      : `Skills published from ${lib.ownerRepo} on skills.sh`,
    category: lib.isOfficial ? "Official" : "Community",
    skills: skillsByLib.get(lib.ownerRepo) ?? [],
  }));
}

export function querySkillsShDirectory(
  options: DirectoryQueryOptions = {}
): DirectoryPageResult {
  const index = ensureCatalogIndex();
  const q = (options.q ?? "").trim().toLowerCase();
  const library = (options.library ?? "").trim().toLowerCase();
  const officialOnly = Boolean(options.officialOnly);
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 50)));

  const terms = q ? q.split(/\s+/).filter(Boolean) : [];
  const matches: CuratedSkillItem[] = [];

  for (const skill of index.skills) {
    if (officialOnly && !skill.isOfficial) continue;
    if (
      library &&
      library !== "all" &&
      skill.librarySlug !== library &&
      skill.sourceRepo.toLowerCase() !== library
    ) {
      continue;
    }
    if (terms.length > 0 && !terms.every((t) => skill.searchText.includes(t))) {
      continue;
    }
    matches.push({
      id: skill.id,
      librarySlug: skill.librarySlug,
      libraryName: skill.libraryName,
      name: skill.name,
      skillSlug: skill.skillSlug,
      sourceRepo: skill.sourceRepo,
      url: skill.url,
      description: skill.description,
      tags: skill.tags,
      faviconUrl: skill.faviconUrl,
      sourceType: skill.sourceType,
      installs: skill.installs,
      isOfficial: skill.isOfficial,
    });
  }

  const start = (page - 1) * limit;
  const pageSkills = matches.slice(start, start + limit);

  return {
    skills: pageSkills,
    total: matches.length,
    page,
    limit,
    hasMore: start + pageSkills.length < matches.length,
    totalCatalogSkills: index.skills.length,
    totalCatalogLibraries: index.libraries.length,
    totalOfficialSkills: index.totalOfficialSkills,
    catalogUpdatedAt: index.generatedAt,
  };
}
