import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { collections, collectionSkills, skills } from "@/db/schema";
import { getServerSession } from "@/lib/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { updateSkillSchema } from "@/lib/validation";

const idSchema = z.uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rate = checkRateLimit(
    `skills-write:${getClientIdentifier(request, session.user.id)}`,
    60,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid skill ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = updateSkillSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, id), eq(skills.userId, session.user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Skill not found." }, { status: 404 });
  }

  const data = parsed.data;
  const updateFields: Partial<typeof skills.$inferInsert> = {};

  if (data.url !== undefined) updateFields.url = data.url;
  if (data.name !== undefined) updateFields.name = data.name;
  if (data.description !== undefined) updateFields.description = data.description;
  if (data.sourceRepo !== undefined) updateFields.sourceRepo = data.sourceRepo;
  if (data.skillSlug !== undefined) updateFields.skillSlug = data.skillSlug;
  if (data.sourceType !== undefined) updateFields.sourceType = data.sourceType;
  if (data.faviconUrl !== undefined) updateFields.faviconUrl = data.faviconUrl;
  if (data.tags !== undefined) updateFields.tags = data.tags;
  if (data.isFavorite !== undefined) updateFields.isFavorite = data.isFavorite;
  if (data.notes !== undefined) updateFields.notes = data.notes;

  const [updated] =
    Object.keys(updateFields).length > 0
      ? await db
          .update(skills)
          .set(updateFields)
          .where(and(eq(skills.id, id), eq(skills.userId, session.user.id)))
          .returning()
      : [existing];

  let finalCollectionIds: string[];
  if (data.collectionIds !== undefined) {
    await db.delete(collectionSkills).where(eq(collectionSkills.skillId, id));
    if (data.collectionIds.length > 0) {
      const owned = await db
        .select({ id: collections.id })
        .from(collections)
        .where(
          and(
            eq(collections.userId, session.user.id),
            inArray(collections.id, data.collectionIds)
          )
        );
      finalCollectionIds = owned.map((c) => c.id);
      if (finalCollectionIds.length > 0) {
        await db
          .insert(collectionSkills)
          .values(
            finalCollectionIds.map((collectionId) => ({
              collectionId,
              skillId: id,
            }))
          )
          .onConflictDoNothing();
      }
    } else {
      finalCollectionIds = [];
    }
  } else {
    const memberships = await db
      .select({ collectionId: collectionSkills.collectionId })
      .from(collectionSkills)
      .where(eq(collectionSkills.skillId, id));
    finalCollectionIds = memberships.map((m) => m.collectionId);
  }

  return NextResponse.json({
    skill: {
      id: updated.id,
      url: updated.url,
      name: updated.name,
      description: updated.description,
      sourceRepo: updated.sourceRepo,
      skillSlug: updated.skillSlug,
      sourceType: updated.sourceType,
      faviconUrl: updated.faviconUrl,
      tags: updated.tags,
      isFavorite: updated.isFavorite,
      notes: updated.notes,
      collectionIds: finalCollectionIds,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rate = checkRateLimit(
    `skills-write:${getClientIdentifier(request, session.user.id)}`,
    60,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid skill ID." }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(skills)
    .where(and(eq(skills.id, id), eq(skills.userId, session.user.id)))
    .returning({ id: skills.id });

  if (!deleted) {
    return NextResponse.json({ error: "Skill not found." }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
