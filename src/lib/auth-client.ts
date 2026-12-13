"use client";

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

export const { signIn, signOut, useSession } = authClient;

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

export function getLoopbackSyncUrl(expectedBaseUrl?: string): string | null {
  if (typeof window === "undefined" || !expectedBaseUrl) return null;
  try {
    const target = new URL(expectedBaseUrl);
    if (
      target.origin !== window.location.origin &&
      isLoopbackHost(window.location.hostname) &&
      isLoopbackHost(target.hostname)
    ) {
      return `${target.origin}/login?from_host=1`;
    }
  } catch {
    return null;
  }
  return null;
}

export async function startGitHubSignIn(expectedBaseUrl?: string): Promise<{
  redirected: boolean;
  error?: string;
}> {
  const syncUrl = getLoopbackSyncUrl(expectedBaseUrl);
  if (syncUrl) {
    window.location.href = syncUrl;
    return { redirected: true };
  }

  try {
    const result = await signIn.social({
      provider: "github",
      callbackURL: "/",
      errorCallbackURL: "/login",
    });

    if (result?.error) {
      return {
        redirected: false,
        error:
          result.error.message ||
          "GitHub OAuth could not start. Check database connectivity and OAuth configuration.",
      };
    }

    return { redirected: true };
  } catch (err) {
    return {
      redirected: false,
      error:
        err instanceof Error
          ? err.message
          : "Unable to initiate GitHub OAuth sign-in",
    };
  }
}
