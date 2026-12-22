export interface CuratedSkillItem {
  id: string;
  librarySlug: string;
  libraryName: string;
  name: string;
  skillSlug: string;
  sourceRepo: string;
  url: string;
  description: string;
  tags: string[];
  faviconUrl: string;
  sourceType: "skills_sh" | "github" | "directory";
  installs: number;
  isOfficial: boolean;
}

export interface CuratedLibrary {
  id: string;
  slug: string;
  name: string;
  ownerRepo: string;
  description: string;
  homepageUrl: string;
  faviconUrl: string;
  category: string;
  isOfficial: boolean;
  skillCount: number;
  totalInstalls: number;
  skills: CuratedSkillItem[];
}

export interface LibrarySummary {
  id: string;
  slug: string;
  name: string;
  ownerRepo: string;
  homepageUrl: string;
  faviconUrl: string;
  isOfficial: boolean;
  skillCount: number;
  totalInstalls: number;
}

export interface DirectoryQueryOptions {
  q?: string;
  library?: string;
  officialOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface DirectoryPageResult {
  skills: CuratedSkillItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  totalCatalogSkills: number;
  totalCatalogLibraries: number;
  totalOfficialSkills: number;
  catalogUpdatedAt?: string;
}
