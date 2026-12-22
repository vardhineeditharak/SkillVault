import { describe, expect, it } from "vitest";
import {
  buildSkillsShUrl,
  querySkillsShDirectory,
} from "@/lib/skills-sh-catalog";
import { buildInstallCommand } from "@/lib/skills-cli";

describe("skills.sh full catalog", () => {
  it("contains over 20,000 unique skills from skills.sh with accurate URL formatting", () => {
    const page1 = querySkillsShDirectory({ page: 1, limit: 50 });
    expect(page1.totalCatalogSkills).toBeGreaterThan(20_000);
    expect(page1.skills.length).toBe(50);
    expect(page1.hasMore).toBe(true);

    expect(buildSkillsShUrl("vercel-labs/skills", "find-skills")).toBe(
      "https://skills.sh/vercel-labs/skills/find-skills"
    );
    expect(buildSkillsShUrl("uizze.sh", "ui-taste")).toBe(
      "https://skills.sh/site/uizze.sh/ui-taste"
    );
  });

  it("supports search, official filtering, and pagination without overlaps", () => {
    const p1 = querySkillsShDirectory({ q: "react", page: 1, limit: 20 });
    const p2 = querySkillsShDirectory({ q: "react", page: 2, limit: 20 });
    expect(p1.total).toBeGreaterThan(20);
    expect(p1.skills.length).toBe(20);
    expect(p2.skills.length).toBeGreaterThan(0);

    const p1Ids = new Set(p1.skills.map((s) => s.id));
    for (const s of p2.skills) {
      expect(p1Ids.has(s.id)).toBe(false);
    }

    const official = querySkillsShDirectory({ officialOnly: true, limit: 10 });
    expect(official.total).toBeGreaterThan(0);
    expect(official.skills.every((s) => s.isOfficial)).toBe(true);
  });

  it("allows dotted domain sources and colon-scoped slugs while keeping shell injection blocked", () => {
    const result = buildInstallCommand([
      {
        id: "1",
        name: "UI Taste",
        sourceRepo: "uizze.sh",
        skillSlug: "ui-taste",
      },
      {
        id: "2",
        name: "React Components",
        sourceRepo: "google-labs-code/stitch-skills",
        skillSlug: "react:components",
      },
      {
        id: "3",
        name: "Unsafe",
        sourceRepo: "claude-office-skills/skills",
        skillSlug: "pdf-merge-&-split",
      },
    ]);

    expect(result.skippedCount).toBe(1);
    expect(result.totalSkills).toBe(2);
    expect(result.command).toBe(
      "npx skills add uizze.sh --skill ui-taste && npx skills add google-labs-code/stitch-skills --skill react:components"
    );
  });
});
