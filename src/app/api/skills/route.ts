import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { collections, collectionSkills, skills } from "@/db/schema";
import { getServerSession } from "@/lib/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { createSkillSchema } from "@/lib/validation";
import { getUserVaultData } from "@/lib/vault-data";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  const rate = checkRateLimit(
    `skills-read:${getClientIdentifier(request, session.user.id)}`,
    60,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const data = await getUserVaultData(session.user.id);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  const rate = checkRateLimit(
    `skills-write:${getClientIdentifier(request, session.user.id)}`,
    40,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createSkillSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid skill payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const db = getDb();

  // Verify any requested collectionIds belong to this user before linking
  let validCollectionIds: string[] = [];
  if (data.collectionIds && data.collectionIds.length > 0) {
    const ownedCollections = await db
      .select({ id: collections.id })
      .from(collections)
      .where(
        and(
          eq(collections.userId, session.user.id),
          inArray(collections.id, data.collectionIds)
        )
      );
    validCollectionIds = ownedCollections.map((c) => c.id);
  }

  const [inserted] = await db
    .insert(skills)
    .values({
      userId: session.user.id,
      url: data.url,
      name: data.name,
      description: data.description,
      sourceRepo: data.sourceRepo,
      skillSlug: data.skillSlug,
      sourceType: data.sourceType,
      faviconUrl: data.faviconUrl ?? null,
      tags: data.tags,
      isFavorite: data.isFavorite,
      notes: data.notes,
    })
    .returning();

  if (validCollectionIds.length > 0) {
    await db
      .insert(collectionSkills)
      .values(
        validCollectionIds.map((collectionId) => ({
          collectionId,
          skillId: inserted.id,
        }))
      )
      .onConflictDoNothing();
  }

  return NextResponse.json(
    {
      skill: {
        id: inserted.id,
        url: inserted.url,
        name: inserted.name,
        description: inserted.description,
        sourceRepo: inserted.sourceRepo,
        skillSlug: inserted.skillSlug,
        sourceType: inserted.sourceType,
        faviconUrl: inserted.faviconUrl,
        tags: inserted.tags,
        isFavorite: inserted.isFavorite,
        notes: inserted.notes,
        collectionIds: validCollectionIds,
        createdAt: inserted.createdAt.toISOString(),
        updatedAt: inserted.updatedAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
