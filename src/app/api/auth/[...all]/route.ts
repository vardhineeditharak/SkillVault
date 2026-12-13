import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { isDatabaseConfigured } from "@/db";
import { getAuth, isGitHubOAuthConfigured } from "@/lib/auth";

function unconfiguredResponse() {
  return NextResponse.json(
    {
      error:
        "Authentication requires DATABASE_URL, GITHUB_CLIENT_ID, and GITHUB_CLIENT_SECRET in .env.local.",
    },
    { status: 503 }
  );
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured() || !isGitHubOAuthConfigured()) {
    return unconfiguredResponse();
  }
  const handler = toNextJsHandler(getAuth());
  return handler.GET(request);
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured() || !isGitHubOAuthConfigured()) {
    return unconfiguredResponse();
  }
  const handler = toNextJsHandler(getAuth());
  return handler.POST(request);
}
