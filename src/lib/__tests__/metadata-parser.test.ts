import { describe, expect, it } from "vitest";
import {
  assertPublicHttpsUrl,
  isRestrictedIp,
  parseSkillMdFrontmatter,
  parseSkillUrl,
} from "@/lib/metadata-parser";

describe("metadata-parser URL parsing", () => {
  it("parses skills.sh URLs into owner/repo and skill slug", () => {
    const parsed = parseSkillUrl(
      "https://skills.sh/vercel-labs/agent-skills/react-best-practices"
    );
    expect(parsed.sourceType).toBe("skills_sh");
    expect(parsed.sourceRepo).toBe("vercel-labs/agent-skills");
    expect(parsed.skillSlug).toBe("react-best-practices");
    expect(parsed.suggestedName).toBe("React Best Practices");
    expect(parsed.rawSkillMdCandidates[0]).toContain(
      "raw.githubusercontent.com/vercel-labs/agent-skills"
    );
  });

  it("parses GitHub tree URLs into owner/repo and skill directory", () => {
    const parsed = parseSkillUrl(
      "https://github.com/emilkowalski/skills/tree/main/skills/ask-sonner"
    );
    expect(parsed.sourceType).toBe("github");
    expect(parsed.sourceRepo).toBe("emilkowalski/skills");
    expect(parsed.skillSlug).toBe("ask-sonner");
    expect(parsed.suggestedName).toBe("Ask Sonner");
    expect(parsed.rawSkillMdCandidates[0]).toBe(
      "https://raw.githubusercontent.com/emilkowalski/skills/main/skills/ask-sonner/SKILL.md"
    );
  });

  it("parses YAML frontmatter including multi-line descriptions", () => {
    const md = `---
name: ask-sonner
description: >
  Guide to Sonner toast notifications
  and theming in React.
---
# Body
`;
    const meta = parseSkillMdFrontmatter(md);
    expect(meta.name).toBe("ask-sonner");
    expect(meta.description).toBe(
      "Guide to Sonner toast notifications and theming in React."
    );
  });
});

describe("metadata-parser SSRF protection", () => {
  it("identifies loopback, private, link-local, and IPv4-mapped IPv6 addresses", () => {
    expect(isRestrictedIp("127.0.0.1")).toBe(true);
    expect(isRestrictedIp("10.0.0.5")).toBe(true);
    expect(isRestrictedIp("172.16.4.2")).toBe(true);
    expect(isRestrictedIp("192.168.1.10")).toBe(true);
    expect(isRestrictedIp("169.254.169.254")).toBe(true);
    expect(isRestrictedIp("::1")).toBe(true);
    expect(isRestrictedIp("fe80::1")).toBe(true);
    expect(isRestrictedIp("fd12:3456::1")).toBe(true);
    expect(isRestrictedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isRestrictedIp("::ffff:7f00:1")).toBe(true);

    expect(isRestrictedIp("140.82.121.4")).toBe(false);
    expect(isRestrictedIp("2606:4700:4700::1111")).toBe(false);
  });

  it("rejects non-HTTPS, localhost, credentials, and private DNS resolutions", async () => {
    await expect(
      assertPublicHttpsUrl("http://skills.sh/vercel-labs/agent-skills")
    ).rejects.toThrow(/https/i);

    await expect(
      assertPublicHttpsUrl("https://user:pass@github.com/vercel-labs/skills")
    ).rejects.toThrow(/credentials/i);

    await expect(
      assertPublicHttpsUrl("https://localhost:3000/api")
    ).rejects.toThrow();

    await expect(
      assertPublicHttpsUrl("https://internal.example.com/skill", async () => [
        { address: "169.254.169.254", family: 4 },
      ])
    ).rejects.toThrow(/restricted/i);

    const ok = await assertPublicHttpsUrl(
      "https://skills.sh/vercel-labs/agent-skills/react-best-practices",
      async () => [{ address: "76.76.21.21", family: 4 }]
    );
    expect(ok.hostname).toBe("skills.sh");
  });
});
