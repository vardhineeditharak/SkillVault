"use client";

import * as React from "react";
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
  className,
}: SkillFaviconProps) {
  const [loadedSrc, setLoadedSrc] = React.useState<string | null>(null);
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const imgRef = React.useRef<HTMLImageElement | null>(null);

  const normalizedSrc = typeof src === "string" ? src.trim() : "";
  const isSafeHttps = normalizedSrc.toLowerCase().startsWith("https://");
  const isLoaded = Boolean(normalizedSrc && loadedSrc === normalizedSrc);
  const isFailed = Boolean(normalizedSrc && failedSrc === normalizedSrc);

  React.useEffect(() => {
    if (!isSafeHttps || isFailed) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoadedSrc(normalizedSrc);
    }
  }, [isSafeHttps, isFailed, normalizedSrc]);

  const initial = (name.trim().charAt(0) || "S").toUpperCase();

  return (
    <div
      className={cn(
        "relative flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/12 bg-[#141414] font-mono text-[11px] font-medium text-[#a1a1a1]",
        className
      )}
    >
      <span aria-hidden="true">{initial}</span>

      {isSafeHttps && !isFailed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={normalizedSrc}
          alt={`${name} logo`}
          width={28}
          height={28}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedSrc(normalizedSrc)}
          onError={() => setFailedSrc(normalizedSrc)}
          className={cn(
            "absolute inset-0 h-full w-full bg-[#141414] object-cover transition-opacity duration-150",
            isLoaded ? "opacity-100" : "opacity-0"
          )}
        />
      )}
    </div>
  );
}
