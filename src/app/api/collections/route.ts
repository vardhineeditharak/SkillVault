import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { collections } from "@/db/schema";
import { getServerSession } from "@/lib/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { createCollectionSchema } from "@/lib/validation";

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
    `collections-read:${getClientIdentifier(request, session.user.id)}`,
    60,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(collections)
    .where(eq(collections.userId, session.user.id))
    .orderBy(collections.name);

  return NextResponse.json({
    collections: rows.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      color: c.color,
      createdAt: c.createdAt.toISOString(),
    })),
  });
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
    `collections-write:${getClientIdentifier(request, session.user.id)}`,
    30,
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

  const parsed = createCollectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid collection payload.",
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const [inserted] = await db
    .insert(collections)
    .values({
      userId: session.user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      color: parsed.data.color,
    })
    .returning();

  return NextResponse.json(
    {
      collection: {
        id: inserted.id,
        name: inserted.name,
        description: inserted.description,
        color: inserted.color,
        skillCount: 0,
        createdAt: inserted.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
