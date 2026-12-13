"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GitHubIcon } from "@/components/ui/github-icon";
import { SkillVaultMark } from "@/components/ui/skillvault-mark";
import type { DatabaseHealthIssue } from "@/db";
import { startGitHubSignIn } from "@/lib/auth-client";

interface GitHubLoginCardProps {
  dbConfigured: boolean;
  dbIssue?: DatabaseHealthIssue;
  githubOAuthConfigured: boolean;
  authBaseUrl: string;
  initialErrorCode?: string;
  initialFromHost?: boolean;
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  state_mismatch:
    "OAuth state cookie did not match. Ensure you start login on the exact host configured in BETTER_AUTH_URL.",
  state_not_found:
    "OAuth state was missing or expired. Try signing in again from this page.",
  invalid_callback_request:
    "GitHub returned an invalid callback request. Verify your GitHub OAuth App callback URL.",
  access_denied: "GitHub authorization was canceled.",
  no_code: "GitHub did not return an authorization code.",
  unable_to_create_user:
    "GitHub account did not expose a verified email or could not be saved to PostgreSQL.",
  unable_to_get_user_info:
    "Could not read your GitHub profile or primary email.",
  email_not_found:
    "GitHub did not return an email address for your account.",
  please_restart_the_process:
    "OAuth session expired during sign-in. Verify your GitHub client secret and callback URL, then try again.",
};

export function GitHubLoginCard({
  dbConfigured,
  dbIssue,
  githubOAuthConfigured,
  authBaseUrl,
  initialErrorCode,
  initialFromHost,
}: GitHubLoginCardProps) {
  const [loading, setLoading] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const dbReady = dbConfigured && !dbIssue;
  const ready = dbReady && githubOAuthConfigured;
  const expectedCallbackUrl = `${authBaseUrl}/api/auth/callback/github`;

  const callbackErrorMessage = initialErrorCode
    ? OAUTH_ERROR_MESSAGES[initialErrorCode] ??
      `GitHub OAuth failed (${initialErrorCode.replace(/[^a-zA-Z0-9_-]/g, "")}).`
    : null;

  async function handleLogin() {
    if (!dbConfigured || !githubOAuthConfigured) {
      toast.warning("Configure DATABASE_URL and GitHub OAuth credentials first");
      return;
    }

    if (dbIssue) {
      toast.error(
        dbIssue === "unreachable"
          ? "PostgreSQL host is unreachable from this server"
          : dbIssue === "schema_missing"
            ? "Database schema is not pushed yet (run npm run db:push)"
            : "PostgreSQL connection check failed"
      );
      return;
    }

    setSubmitError(null);
    setLoading(true);
    const outcome = await startGitHubSignIn(authBaseUrl);
    if (outcome.error) {
      setSubmitError(outcome.error);
      toast.error(outcome.error);
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-[#ededed]/[0.1] bg-[#19191b] p-6 sm:p-8 shadow-[0_16px_48px_rgba(0,0,0,0.45)]">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#ededed]/[0.1] bg-[#232325] text-[#ededed]">
          <SkillVaultMark size={22} />
        </div>
        <div>
          <h1 className="text-[18px] font-medium leading-6 text-[#ededed]">
            Sign in to SkillVault
          </h1>
          <p className="mt-1 text-[13px] leading-5 text-[#a1a1a6]">
            Personal bookmarks and collections via GitHub OAuth
          </p>
        </div>
      </div>

      {initialFromHost && (
        <div className="mb-4 rounded-lg border border-[#ededed]/[0.1] bg-[#232325] px-3 py-2 text-[13px] leading-5 text-[#a1a1a6]">
          Switched to{" "}
          <code className="font-mono text-[#ededed]">{authBaseUrl}</code> so
          cookies match your configured OAuth callback host.
        </div>
      )}

      {(submitError || callbackErrorMessage) && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 p-3 text-[13px] leading-5 text-[#ededed]"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#e5484d]"
            strokeWidth={1.5}
          />
          <span>{submitError || callbackErrorMessage}</span>
        </div>
      )}

      <Button
        type="button"
        size="lg"
        onClick={handleLogin}
        disabled={loading || !ready}
        className="w-full justify-center gap-2"
      >
        <GitHubIcon className="h-4 w-4" />
        <span>
          {loading ? "Redirecting to GitHub" : "Continue with GitHub"}
        </span>
      </Button>

      <div className="mt-5 flex items-start gap-3 rounded-lg border border-[#ededed]/[0.08] bg-[#0f0f10] p-3 text-[13px] leading-5 text-[#a1a1a6]">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[#ededed]"
          strokeWidth={1.5}
        />
        <p className="min-w-0">
          Better Auth stores{" "}
          <code className="font-mono text-[#ededed]">HttpOnly</code> session
          cookies in PostgreSQL. GitHub callback URL:
          <code className="mt-1 block break-words font-mono text-[12px] text-[#ededed]">
            {expectedCallbackUrl}
          </code>
        </p>
      </div>

      {!ready && (
        <div className="mt-4 space-y-2 rounded-lg border border-[#ededed]/[0.08] bg-[#232325] p-4 text-[13px] leading-5 text-[#a1a1a6]">
          <p className="font-medium text-[#ededed]">
            {dbIssue === "unreachable"
              ? "PostgreSQL connection unavailable"
              : dbIssue === "schema_missing"
                ? "Database migration required"
                : "Environment setup required for sign-in"}
          </p>
          <ul className="list-disc space-y-1 pl-4">
            {!dbConfigured && (
              <li>
                Set{" "}
                <code className="font-mono text-[#ededed]">DATABASE_URL</code>{" "}
                (Neon Postgres or{" "}
                <code className="font-mono text-[#ededed]">
                  docker compose up -d
                </code>
                ) and run{" "}
                <code className="font-mono text-[#ededed]">
                  npm run db:push
                </code>
              </li>
            )}
            {dbIssue === "unreachable" && (
              <li>
                Cannot reach the host in{" "}
                <code className="font-mono text-[#ededed]">DATABASE_URL</code>.
                If your network DNS refuses{" "}
                <code className="font-mono text-[#ededed]">*.neon.tech</code>,
                switch DNS to{" "}
                <code className="font-mono text-[#ededed]">8.8.8.8</code> /{" "}
                <code className="font-mono text-[#ededed]">1.1.1.1</code> or
                use local Docker Postgres.
              </li>
            )}
            {dbIssue === "schema_missing" && (
              <li>
                Database connected, but required tables are missing. Run{" "}
                <code className="font-mono text-[#ededed]">
                  npm run db:push
                </code>{" "}
                and{" "}
                <code className="font-mono text-[#ededed]">
                  npm run db:seed
                </code>
                .
              </li>
            )}
            {!githubOAuthConfigured && (
              <li>
                Create a GitHub OAuth App with callback{" "}
                <code className="font-mono break-words text-[#ededed]">
                  {expectedCallbackUrl}
                </code>{" "}
                and set{" "}
                <code className="font-mono text-[#ededed]">
                  GITHUB_CLIENT_ID
                </code>{" "}
                and{" "}
                <code className="font-mono text-[#ededed]">
                  GITHUB_CLIENT_SECRET
                </code>
              </li>
            )}
          </ul>
        </div>
      )}

      <div className="mt-6 border-t border-[#ededed]/[0.08] pt-4 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#a1a1a6] hover:text-[#ededed]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>Back to directory</span>
        </Link>
      </div>
    </div>
  );
}
