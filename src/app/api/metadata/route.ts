import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { fetchSafeMetadata } from "@/lib/metadata-parser";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { metadataRequestSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required to fetch metadata." },
      { status: 401 }
    );
  }

  const rate = checkRateLimit(
    `metadata:${getClientIdentifier(request, session.user.id)}`,
    25,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again in a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = metadataRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid URL." },
      { status: 400 }
    );
  }

  try {
    const metadata = await fetchSafeMetadata(parsed.data.url);
    return NextResponse.json({ metadata });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to inspect URL.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
