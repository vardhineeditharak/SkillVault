import crypto from "node:crypto";
import { headers } from "next/headers";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { nextCookies } from "better-auth/next-js";
import { getDb, isDatabaseConfigured } from "@/db";
import * as schema from "@/db/schema";

let ephemeralDevSecret: string | null = null;

function resolveAuthSecret(): string {
  const configured = process.env.BETTER_AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "BETTER_AUTH_SECRET must be set to a cryptographically strong secret in production."
    );
  }

  if (!ephemeralDevSecret) {
    console.warn(
      "[SkillVault] BETTER_AUTH_SECRET is unset; generating ephemeral dev secret (instance-isolated)."
    );
    ephemeralDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralDevSecret;
}

export function isGitHubOAuthConfigured(): boolean {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  return Boolean(clientId && clientSecret);
}

function normalizeOriginUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/+$/, "") || null;
  }
}

function normalizeVercelHost(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return normalizeOriginUrl(trimmed);
  }
  return normalizeOriginUrl(`https://${trimmed}`);
}

export function resolveAppBaseUrl(): string {
  return (
    normalizeOriginUrl(process.env.BETTER_AUTH_URL) ||
    normalizeOriginUrl(process.env.NEXT_PUBLIC_APP_URL) ||
    normalizeVercelHost(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeVercelHost(process.env.VERCEL_URL) ||
    "http://localhost:3000"
  );
}

export function resolveTrustedOrigins(): string[] {
  const candidates = [
    resolveAppBaseUrl(),
    normalizeOriginUrl(process.env.NEXT_PUBLIC_APP_URL),
    normalizeVercelHost(process.env.VERCEL_PROJECT_PRODUCTION_URL),
    normalizeVercelHost(process.env.VERCEL_URL),
    normalizeVercelHost(process.env.VERCEL_BRANCH_URL),
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:*",
    "http://127.0.0.1:*",
  ];

  const unique = new Set<string>();
  for (const item of candidates) {
    if (item) unique.add(item);
  }
  return Array.from(unique);
}

let cachedAuth: ReturnType<typeof createAuthInstance> | null = null;

function createAuthInstance() {
  const db = getDb();
  const baseURL = resolveAppBaseUrl();
  const githubEnabled = isGitHubOAuthConfigured();

  return betterAuth({
    appName: "SkillVault",
    baseURL,
    secret: resolveAuthSecret(),
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh every 24h
      cookieCache: {
        enabled: false,
      },
    },
    socialProviders: githubEnabled
      ? {
          github: {
            clientId: process.env.GITHUB_CLIENT_ID!.trim(),
            clientSecret: process.env.GITHUB_CLIENT_SECRET!.trim(),
          },
        }
      : undefined,
    trustedOrigins: resolveTrustedOrigins(),
    plugins: [nextCookies()],
  });
}

export function getAuth() {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL must be configured before initializing auth.");
  }

  if (!cachedAuth) {
    cachedAuth = createAuthInstance();
  }
  return cachedAuth;
}

export interface ServerUserSession {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
  session: {
    id: string;
    expiresAt: Date;
  };
}

export async function getServerSession(): Promise<ServerUserSession | null> {
  if (!isDatabaseConfigured()) {
    return null;
  }

  try {
    const auth = getAuth();
    const requestHeaders = await headers();
    const result = await auth.api.getSession({
      headers: requestHeaders,
    });
    if (!result?.user || !result?.session) {
      return null;
    }

    return {
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        image: result.user.image ?? null,
      },
      session: {
        id: result.session.id,
        expiresAt: result.session.expiresAt,
      },
    };
  } catch {
    return null;
  }
}
