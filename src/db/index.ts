import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import {
  drizzle as drizzlePg,
  type NodePgDatabase,
} from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type SkillVaultDb = NodePgDatabase<typeof schema>;

let cachedDb: SkillVaultDb | null = null;
let cachedPool: Pool | null = null;

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && url.length > 0);
}

function isNeonConnectionUrl(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    return (
      parsed.hostname.endsWith(".neon.tech") ||
      parsed.hostname.endsWith(".neon.build")
    );
  } catch {
    return false;
  }
}

/**
 * Returns a lazy singleton Drizzle database instance.
 * Uses Neon serverless HTTP when pointing at Neon Postgres, and node-postgres
 * Pool when connecting to standard/local Docker Postgres.
 */
export function getDb(): SkillVaultDb {
  if (cachedDb) {
    return cachedDb;
  }

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env.local and provide a Neon or PostgreSQL connection string."
    );
  }

  if (isNeonConnectionUrl(connectionString)) {
    const sqlClient = neon(connectionString);
    cachedDb = drizzleNeon({
      client: sqlClient,
      schema,
    }) as unknown as SkillVaultDb;
    return cachedDb;
  }

  const useSsl =
    connectionString.includes("sslmode=require") ||
    connectionString.includes("sslmode=verify-full");

  cachedPool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 5_000,
    ssl: useSsl ? { rejectUnauthorized: true } : undefined,
  });

  cachedDb = drizzlePg({ client: cachedPool, schema });
  return cachedDb;
}

export type DatabaseHealthIssue =
  | "unconfigured"
  | "unreachable"
  | "schema_missing"
  | "unknown";

export interface DatabaseHealth {
  ok: boolean;
  issue?: DatabaseHealthIssue;
}

function extractPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const obj = error as Record<string, unknown>;
  if (typeof obj.code === "string") return obj.code;
  if (obj.cause) return extractPgErrorCode(obj.cause);
  if (obj.sourceError) return extractPgErrorCode(obj.sourceError);
  return undefined;
}

function collectErrorText(error: unknown): string {
  if (!error) return "";
  if (error instanceof Error) {
    const extra = error as Error & { cause?: unknown; sourceError?: unknown };
    return `${error.message} ${collectErrorText(extra.cause)} ${collectErrorText(extra.sourceError)}`;
  }
  return String(error);
}

export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  if (!isDatabaseConfigured()) {
    return { ok: false, issue: "unconfigured" };
  }

  try {
    const db = getDb();
    await Promise.all([
      db.select({ id: schema.libraries.id }).from(schema.libraries).limit(1),
      db
        .select({ id: schema.verification.id })
        .from(schema.verification)
        .limit(1),
    ]);
    return { ok: true };
  } catch (error) {
    const code = extractPgErrorCode(error);
    const text = collectErrorText(error).toLowerCase();

    if (
      code === "42P01" ||
      (text.includes("relation") && text.includes("does not exist"))
    ) {
      return { ok: false, issue: "schema_missing" };
    }

    if (
      code === "ENOTFOUND" ||
      code === "ECONNREFUSED" ||
      code === "ETIMEDOUT" ||
      code === "EAI_AGAIN" ||
      text.includes("fetch failed") ||
      text.includes("enotfound") ||
      text.includes("econnrefused") ||
      text.includes("etimedout")
    ) {
      return { ok: false, issue: "unreachable" };
    }

    return { ok: false, issue: "unknown" };
  }
}

export async function checkDatabaseReachable(): Promise<boolean> {
  const health = await checkDatabaseHealth();
  return health.ok;
}
