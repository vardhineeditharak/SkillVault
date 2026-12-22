import { checkDatabaseHealth, isDatabaseConfigured } from "@/db";
import {
  getServerSession,
  isGitHubOAuthConfigured,
  resolveAppBaseUrl,
} from "@/lib/auth";
import {
  getTopSkillsShLibraries,
  querySkillsShDirectory,
} from "@/lib/skills-sh-catalog";
import { getUserVaultData } from "@/lib/vault-data";
import { SkillVaultApp } from "@/components/shell/skillvault-app";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const dbConfigured = isDatabaseConfigured();
  const githubConfigured = isGitHubOAuthConfigured();
  const authBaseUrl = resolveAppBaseUrl();

  const initialDirectory = querySkillsShDirectory({ page: 1, limit: 50 });
  const topLibraries = getTopSkillsShLibraries(30);

  const [session, dbHealth] = await Promise.all([
    getServerSession(),
    checkDatabaseHealth(),
  ]);

  const vault = session
    ? await getUserVaultData(session.user.id)
    : { skills: [], collections: [] };

  return (
    <SkillVaultApp
      initialUser={session?.user ?? null}
      initialDirectory={initialDirectory}
      topLibraries={topLibraries}
      initialVaultSkills={vault.skills}
      initialVaultCollections={vault.collections}
      dbConfigured={dbConfigured}
      dbIssue={dbHealth.issue}
      githubOAuthConfigured={githubConfigured}
      authBaseUrl={authBaseUrl}
    />
  );
}
