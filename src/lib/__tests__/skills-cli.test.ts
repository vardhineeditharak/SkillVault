import { describe, expect, it } from "vitest";
import { buildInstallCommand } from "@/lib/skills-cli";

describe("buildInstallCommand", () => {
  it("combines multiple skills from the same repository using repeated --skill flags", () => {
    const result = buildInstallCommand(
      [
        {
          id: "1",
          name: "React Best Practices",
          sourceRepo: "vercel-labs/agent-skills",
          skillSlug: "react-best-practices",
        },
        {
          id: "2",
          name: "Web Design Guidelines",
          sourceRepo: "vercel-labs/agent-skills",
          skillSlug: "web-design-guidelines",
        },
      ],
      { yes: true }
    );

    expect(result.totalSkills).toBe(2);
    expect(result.totalRepos).toBe(1);
    expect(result.command).toBe(
      "npx skills add vercel-labs/agent-skills --skill react-best-practices --skill web-design-guidelines -y"
    );
    expect(result.command).not.toMatch(/(^|\s)-g(\s|$)/);
  });

  it("groups skills by repository and chains distinct repositories cleanly", () => {
    const result = buildInstallCommand(
      [
        {
          id: "1",
          name: "React Best Practices",
          sourceRepo: "vercel-labs/agent-skills",
          skillSlug: "react-best-practices",
        },
        {
          id: "2",
          name: "Ask Sonner",
          sourceRepo: "emilkowalski/skills",
          skillSlug: "ask-sonner",
        },
        {
          id: "3",
          name: "Frontend Design",
          sourceRepo: "vercel-labs/agent-skills",
          skillSlug: "frontend-design",
        },
        {
          id: "4",
          name: "Animate",
          sourceRepo: "emilkowalski/skills",
          skillSlug: "animate",
        },
      ],
      { yes: false, agents: ["claude-code", "cursor"] }
    );

    expect(result.totalSkills).toBe(4);
    expect(result.totalRepos).toBe(2);
    expect(result.command).toBe(
      "npx skills add vercel-labs/agent-skills --skill react-best-practices --skill frontend-design -a claude-code -a cursor && npx skills add emilkowalski/skills --skill ask-sonner --skill animate -a claude-code -a cursor"
    );
  });

  it("supports PowerShell semicolon chaining and deduplicates repeated slugs", () => {
    const result = buildInstallCommand(
      [
        {
          id: "1",
          name: "Neon",
          sourceRepo: "neondatabase/agent-skills",
          skillSlug: "neon",
        },
        {
          id: "2",
          name: "Neon Duplicate",
          sourceRepo: "neondatabase/agent-skills",
          skillSlug: "neon",
        },
        {
          id: "3",
          name: "Agent Browser",
          sourceRepo: "vercel-labs/agent-browser",
          skillSlug: "agent-browser",
        },
      ],
      { shell: "powershell" }
    );

    expect(result.totalSkills).toBe(2);
    expect(result.command).toBe(
      "npx skills add neondatabase/agent-skills --skill neon ; npx skills add vercel-labs/agent-browser --skill agent-browser"
    );
  });

  it("skips unsafe shell-injection payloads in repo or skill slugs", () => {
    const result = buildInstallCommand([
      {
        id: "bad-1",
        name: "Evil",
        sourceRepo: "owner/repo; rm -rf /",
        skillSlug: "test",
      },
      {
        id: "bad-2",
        name: "Evil 2",
        sourceRepo: "owner/repo",
        skillSlug: "skill$(whoami)",
      },
      {
        id: "good",
        name: "Find Skills",
        sourceRepo: "vercel-labs/skills",
        skillSlug: "find-skills",
      },
    ]);

    expect(result.skippedCount).toBe(2);
    expect(result.totalSkills).toBe(1);
    expect(result.command).toBe(
      "npx skills add vercel-labs/skills --skill find-skills"
    );
  });
});
