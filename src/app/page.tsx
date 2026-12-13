import { checkDatabaseHealth, isDatabaseConfigured } from "@/db";
import {
  getServerSession,
  isGitHubOAuthConfigured,
  resolveAppBaseUrl,
} from "@/lib/auth";
import { getCuratedLibrariesCatalog, getUserVaultData } from "@/lib/vault-data";
import { SkillVaultApp } from "@/components/shell/skillvault-app";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const dbConfigured = isDatabaseConfigured();
  const githubConfigured = isGitHubOAuthConfigured();
  const authBaseUrl = resolveAppBaseUrl();

  const [session, libraries, dbHealth] = await Promise.all([
    getServerSession(),
    getCuratedLibrariesCatalog(),
    checkDatabaseHealth(),
  ]);

  const vault = session
    ? await getUserVaultData(session.user.id)
    : { skills: [], collections: [] };

  return (
    <SkillVaultApp
      initialUser={session?.user ?? null}
      libraries={libraries}
      initialVaultSkills={vault.skills}
      initialVaultCollections={vault.collections}
      dbConfigured={dbConfigured}
      dbIssue={dbHealth.issue}
      githubOAuthConfigured={githubConfigured}
      authBaseUrl={authBaseUrl}
    />
  );
}
