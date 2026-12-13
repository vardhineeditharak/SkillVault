"use client";

import * as React from "react";
import { Globe, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

interface SkillFaviconProps {
  src?: string | null;
  name: string;
  sourceType?: "skills_sh" | "github" | "directory";
  className?: string;
}

export function SkillFavicon({
  src,
  name,
  sourceType = "directory",
  className,
}: SkillFaviconProps) {
  const [loadedSrc, setLoadedSrc] = React.useState<string | null>(null);
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);

  const isSafeHttps =
    typeof src === "string" && src.trim().toLowerCase().startsWith("https://");
  const isLoaded = Boolean(src && loadedSrc === src);
  const isFailed = Boolean(src && failedSrc === src);

  return (
    <div
      className={cn(
        "relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#ededed]/[0.08] bg-[#232325] text-[#a1a1a6]",
        className
      )}
    >
      {/* Keep a fallback icon mounted underneath until the image finishes loading */}
      {sourceType === "skills_sh" ? (
        <Terminal className="h-4 w-4" strokeWidth={1.5} />
      ) : (
        <Globe className="h-4 w-4" strokeWidth={1.5} />
      )}

      {isSafeHttps && !isFailed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src!}
          alt={`${name} icon`}
          width={32}
          height={32}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedSrc(src ?? null)}
          onError={() => setFailedSrc(src ?? null)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-150",
            isLoaded ? "opacity-100" : "opacity-0"
          )}
        />
      )}
    </div>
  );
}
