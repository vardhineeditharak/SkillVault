import {
  SKILL_SLUG_REGEX,
  SOURCE_REPO_REGEX,
  SUPPORTED_AGENTS,
  type SupportedAgentId,
} from "./validation";

export interface InstallableSkill {
  id: string;
  name: string;
  sourceRepo: string;
  skillSlug: string;
}

export type ShellKind = "bash" | "powershell";

export interface CliOptions {
  global?: boolean;
  yes?: boolean;
  agents?: SupportedAgentId[];
  shell?: ShellKind;
}

export interface RepoCommandGroup {
  sourceRepo: string;
  skillSlugs: string[];
  command: string;
}

export interface CliBuildResult {
  command: string;
  perRepoCommands: RepoCommandGroup[];
  totalSkills: number;
  totalRepos: number;
  skippedCount: number;
}

const ALLOWED_AGENT_SET = new Set<string>(SUPPORTED_AGENTS.map((a) => a.id));

/**
 * Generates a single shell-safe `npx skills add` installation command supporting
 * multiple skills from both the same repository (--skill a --skill b) and
 * distinct repositories (chained per repository).
 */
export function buildInstallCommand(
  selectedSkills: InstallableSkill[],
  options: CliOptions = {}
): CliBuildResult {
  const {
    global = false,
    yes = false,
    agents = [],
    shell = "bash",
  } = options;

  const grouped = new Map<string, string[]>();
  let skippedCount = 0;

  for (const item of selectedSkills) {
    const repo = item.sourceRepo.trim();
    const slug = item.skillSlug.trim();

    if (!SOURCE_REPO_REGEX.test(repo) || !SKILL_SLUG_REGEX.test(slug)) {
      skippedCount += 1;
      continue;
    }

    const existing = grouped.get(repo);
    if (existing) {
      if (!existing.includes(slug)) {
        existing.push(slug);
      }
    } else {
      grouped.set(repo, [slug]);
    }
  }

  const safeAgents = Array.from(
    new Set(agents.filter((agent) => ALLOWED_AGENT_SET.has(agent)))
  );

  const flagSuffixParts: string[] = [];
  if (global) {
    flagSuffixParts.push("-g");
  }
  for (const agent of safeAgents) {
    flagSuffixParts.push(`-a ${agent}`);
  }
  if (yes) {
    flagSuffixParts.push("-y");
  }

  const perRepoCommands: RepoCommandGroup[] = [];
  let totalSkills = 0;

  for (const [sourceRepo, skillSlugs] of grouped.entries()) {
    totalSkills += skillSlugs.length;
    const skillFlags = skillSlugs.map((slug) => `--skill ${slug}`).join(" ");
    const parts = ["npx skills add", sourceRepo, skillFlags, ...flagSuffixParts];
    perRepoCommands.push({
      sourceRepo,
      skillSlugs,
      command: parts.join(" "),
    });
  }

  const joiner = shell === "powershell" ? " ; " : " && ";
  const command = perRepoCommands.map((group) => group.command).join(joiner);

  return {
    command,
    perRepoCommands,
    totalSkills,
    totalRepos: perRepoCommands.length,
    skippedCount,
  };
}
