import { redirect } from "next/navigation";
import { checkDatabaseHealth, isDatabaseConfigured } from "@/db";
import {
  getServerSession,
  isGitHubOAuthConfigured,
  resolveAppBaseUrl,
} from "@/lib/auth";
import { GitHubLoginCard } from "@/components/auth/github-login-card";

export const dynamic = "force-dynamic";

interface LoginSearchParams {
  error?: string;
  from_host?: string;
}

interface LoginPageProps {
  searchParams?: Promise<LoginSearchParams>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [session, dbHealth, resolvedParams] = await Promise.all([
    getServerSession(),
    checkDatabaseHealth(),
    searchParams ?? Promise.resolve<LoginSearchParams>({}),
  ]);

  if (session) {
    redirect("/");
  }

  const rawError =
    typeof resolvedParams?.error === "string"
      ? resolvedParams.error
      : undefined;
  const fromHost = resolvedParams?.from_host === "1";

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#141415] px-4 py-12">
      <GitHubLoginCard
        dbConfigured={isDatabaseConfigured()}
        dbIssue={dbHealth.issue}
        githubOAuthConfigured={isGitHubOAuthConfigured()}
        authBaseUrl={resolveAppBaseUrl()}
        initialErrorCode={rawError}
        initialFromHost={fromHost}
      />
    </main>
  );
}
