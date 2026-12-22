import { z } from "zod";

export const SOURCE_REPO_REGEX =
  /^(?:[a-zA-Z0-9._-]{1,100}\/[a-zA-Z0-9._-]{1,100}|[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)$/;
export const SKILL_SLUG_REGEX = /^[a-zA-Z0-9._:-]{1,100}$/;
export const TAG_REGEX = /^[a-zA-Z0-9._+\- ]{1,32}$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const SUPPORTED_AGENTS = [
  { id: "claude-code", label: "Claude Code" },
  { id: "cursor", label: "Cursor" },
  { id: "codex", label: "Codex" },
  { id: "antigravity", label: "Antigravity" },
  { id: "windsurf", label: "Windsurf" },
  { id: "opencode", label: "OpenCode" },
  { id: "github-copilot", label: "GitHub Copilot" },
] as const;

export type SupportedAgentId = (typeof SUPPORTED_AGENTS)[number]["id"];

export const httpsUrlSchema = z
  .url("Enter a valid URL starting with https://")
  .max(2048, "URL must be at most 2048 characters")
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return (
          parsed.protocol === "https:" &&
          !parsed.username &&
          !parsed.password &&
          (parsed.port === "" || parsed.port === "443")
        );
      } catch {
        return false;
      }
    },
    { message: "Only clean https:// URLs without credentials are allowed" }
  );

export const sourceRepoSchema = z
  .string()
  .trim()
  .min(3, "Repository must be in owner/repo format")
  .max(201, "Repository identifier is too long")
  .regex(
    SOURCE_REPO_REGEX,
    "Repository must match owner/repo using letters, numbers, '.', '_' or '-'"
  );

export const skillSlugSchema = z
  .string()
  .trim()
  .min(1, "Skill slug is required")
  .max(100, "Skill slug must be at most 100 characters")
  .regex(
    SKILL_SLUG_REGEX,
    "Skill slug can only contain letters, numbers, '.', '_' or '-'"
  );

export const tagsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(TAG_REGEX, "Tags may only contain letters, numbers, spaces, '.', '+', '_' or '-'")
      .transform((t) => t.toLowerCase())
  )
  .max(12, "At most 12 tags per skill")
  .transform((arr) => Array.from(new Set(arr)));

export const sourceTypeSchema = z.enum(["skills_sh", "github", "directory"]);

export const metadataRequestSchema = z.object({
  url: httpsUrlSchema,
});

export const createSkillSchema = z.object({
  url: httpsUrlSchema,
  name: z
    .string()
    .trim()
    .min(1, "Skill name is required")
    .max(120, "Skill name must be at most 120 characters"),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters")
    .default(""),
  sourceRepo: sourceRepoSchema,
  skillSlug: skillSlugSchema,
  sourceType: sourceTypeSchema.default("directory"),
  faviconUrl: httpsUrlSchema.nullable().optional(),
  tags: tagsSchema.default([]),
  isFavorite: z.boolean().default(false),
  notes: z.string().trim().max(2000, "Notes must be at most 2000 characters").default(""),
  collectionIds: z.array(z.uuid()).max(20).optional(),
});

export const updateSkillSchema = z.object({
  url: httpsUrlSchema.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  sourceRepo: sourceRepoSchema.optional(),
  skillSlug: skillSlugSchema.optional(),
  sourceType: sourceTypeSchema.optional(),
  faviconUrl: httpsUrlSchema.nullable().optional(),
  tags: tagsSchema.optional(),
  isFavorite: z.boolean().optional(),
  notes: z.string().trim().max(2000).optional(),
  collectionIds: z.array(z.uuid()).max(20).optional(),
});

export const createCollectionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Collection name is required")
    .max(64, "Collection name must be at most 64 characters"),
  description: z.string().trim().max(240).default(""),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Color must be a 6-digit hex code")
    .default("#10b981"),
});

export const updateCollectionSchema = z.object({
  name: z.string().trim().min(1).max(64).optional(),
  description: z.string().trim().max(240).optional(),
  color: z.string().trim().regex(HEX_COLOR_REGEX).optional(),
});

export const collectionMembershipSchema = z.object({
  collectionId: z.uuid(),
  skillId: z.uuid(),
  action: z.enum(["add", "remove"]),
});

export function normalizeSafeRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/"
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("\0")
  ) {
    return fallback;
  }
  return trimmed;
}
