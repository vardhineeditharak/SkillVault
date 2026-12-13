import { afterEach, describe, expect, it } from "vitest";
import { resolveAppBaseUrl, resolveTrustedOrigins } from "@/lib/auth";

const ORIG_BETTER_AUTH_URL = process.env.BETTER_AUTH_URL;
const ORIG_PUBLIC_URL = process.env.NEXT_PUBLIC_APP_URL;
const ORIG_VERCEL_PROD = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const ORIG_VERCEL_URL = process.env.VERCEL_URL;

afterEach(() => {
  if (ORIG_BETTER_AUTH_URL === undefined) {
    delete process.env.BETTER_AUTH_URL;
  } else {
    process.env.BETTER_AUTH_URL = ORIG_BETTER_AUTH_URL;
  }
  if (ORIG_PUBLIC_URL === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = ORIG_PUBLIC_URL;
  }
  if (ORIG_VERCEL_PROD === undefined) {
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  } else {
    process.env.VERCEL_PROJECT_PRODUCTION_URL = ORIG_VERCEL_PROD;
  }
  if (ORIG_VERCEL_URL === undefined) {
    delete process.env.VERCEL_URL;
  } else {
    process.env.VERCEL_URL = ORIG_VERCEL_URL;
  }
});

describe("auth URL and trusted origins resolution", () => {
  it("strips trailing slashes from BETTER_AUTH_URL", () => {
    process.env.BETTER_AUTH_URL = "http://127.0.0.1:3000/";
    process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3000";

    expect(resolveAppBaseUrl()).toBe("http://127.0.0.1:3000");
    expect(resolveTrustedOrigins()).toContain("http://127.0.0.1:3000");
    expect(resolveTrustedOrigins()).not.toContain("http://127.0.0.1:3000/");
  });

  it("includes both localhost and 127.0.0.1 origins with no duplicates", () => {
    process.env.BETTER_AUTH_URL = "http://localhost:3000";
    process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3000/";

    const origins = resolveTrustedOrigins();
    expect(origins).toContain("http://localhost:3000");
    expect(origins).toContain("http://127.0.0.1:3000");
    expect(origins).toContain("http://localhost:*");
    expect(origins).toContain("http://127.0.0.1:*");
    expect(new Set(origins).size).toBe(origins.length);
  });

  it("rejects non-http schemes in env base URL and falls back safely", () => {
    process.env.BETTER_AUTH_URL = "javascript:alert(1)";
    process.env.NEXT_PUBLIC_APP_URL = "";
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;

    expect(resolveAppBaseUrl()).toBe("http://localhost:3000");
  });

  it("derives https origin from Vercel host environment variables", () => {
    delete process.env.BETTER_AUTH_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "skillvault.vercel.app";
    process.env.VERCEL_URL = "skillvault-preview.vercel.app";

    expect(resolveAppBaseUrl()).toBe("https://skillvault.vercel.app");
    expect(resolveTrustedOrigins()).toContain("https://skillvault.vercel.app");
    expect(resolveTrustedOrigins()).toContain("https://skillvault-preview.vercel.app");
  });
});
