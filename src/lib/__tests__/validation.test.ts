import { describe, expect, it } from "vitest";
import { maskEmail } from "@/lib/utils";
import {
  createSkillSchema,
  normalizeSafeRedirectPath,
} from "@/lib/validation";

describe("validation and PII masking", () => {
  it("masks user email addresses for UI labels", () => {
    expect(maskEmail("alex.dev@example.com")).toBe("a***@example.com");
    expect(maskEmail("a@b.io")).toBe("***");
    expect(maskEmail(null)).toBe("");
  });

  it("prevents open-redirect URLs in callback normalization", () => {
    expect(normalizeSafeRedirectPath("/vault")).toBe("/vault");
    expect(normalizeSafeRedirectPath("//evil.com")).toBe("/");
    expect(normalizeSafeRedirectPath("https://evil.com")).toBe("/");
    expect(normalizeSafeRedirectPath("/\\evil.com")).toBe("/");
  });

  it("accepts valid skill payloads and rejects unsafe repo names or javascript URLs", () => {
    const valid = createSkillSchema.safeParse({
      url: "https://skills.sh/emilkowalski/skills/ask-sonner",
      name: "Ask Sonner",
      sourceRepo: "emilkowalski/skills",
      skillSlug: "ask-sonner",
      sourceType: "skills_sh",
      tags: ["Sonner", "Toasts", "sonner"],
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.tags).toEqual(["sonner", "toasts"]);
    }

    const badUrl = createSkillSchema.safeParse({
      url: "javascript:alert(1)",
      name: "XSS",
      sourceRepo: "owner/repo",
      skillSlug: "xss",
    });
    expect(badUrl.success).toBe(false);

    const badRepo = createSkillSchema.safeParse({
      url: "https://github.com/owner/repo",
      name: "Bad",
      sourceRepo: "owner/repo && curl evil.com",
      skillSlug: "ok",
    });
    expect(badRepo.success).toBe(false);
  });
});
