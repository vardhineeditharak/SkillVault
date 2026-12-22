"use client";

import * as React from "react";
import { ArrowUpRight, BadgeCheck, Pencil, Trash2 } from "lucide-react";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Heart,
  Plus,
} from "lucide";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AppMorphIcon } from "@/components/ui/morph-icon";
import { SkillFavicon } from "@/components/skills/skill-favicon";
import { buildInstallCommand } from "@/lib/skills-cli";
import { cn } from "@/lib/utils";
import type { DisplaySkill } from "./skill-card";

interface SkillRowProps {
  skill: DisplaySkill;
  rank?: number;
  selected: boolean;
  mode: "explore" | "vault";
  onToggleSelect: (skill: DisplaySkill) => void;
  onSaveToVault?: (skill: DisplaySkill) => Promise<void>;
  onToggleFavorite?: (skill: DisplaySkill) => Promise<void>;
  onEdit?: (skill: DisplaySkill) => void;
  onRequestDelete?: (skill: DisplaySkill) => void;
}

function formatInstallsCompact(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1)}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1)}K`;
  }
  return String(count);
}

export function SkillRow({
  skill,
  rank,
  selected,
  mode,
  onToggleSelect,
  onSaveToVault,
  onToggleFavorite,
  onEdit,
  onRequestDelete,
}: SkillRowProps) {
  const [copiedSingle, setCopiedSingle] = React.useState(false);
  const [savingVault, setSavingVault] = React.useState(false);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopySingleCommand() {
    const built = buildInstallCommand([
      {
        id: skill.id,
        name: skill.name,
        sourceRepo: skill.sourceRepo,
        skillSlug: skill.skillSlug,
      },
    ]);
    if (!built.command) {
      toast.error("Invalid repository or skill slug for CLI command");
      return;
    }
    try {
      await navigator.clipboard.writeText(built.command);
      setCopiedSingle(true);
      toast.success(`Copied install command for ${skill.name}`, {
        description: built.command,
      });
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedSingle(false), 1800);
    } catch {
      toast.error("Clipboard permission denied");
    }
  }

  async function handleSaveToVault() {
    if (!onSaveToVault || savingVault) return;
    setSavingVault(true);
    try {
      await onSaveToVault(skill);
    } finally {
      setSavingVault(false);
    }
  }

  const hasInstalls = typeof skill.installs === "number" && skill.installs > 0;
  const displayDescription =
    skill.description && skill.description.trim().length > 0
      ? skill.description.trim()
      : null;

  return (
    <div
      className={cn(
        "hover-row group grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 gap-y-2 px-3 py-3 transition-colors duration-150 sm:grid-cols-[2.5rem_2rem_1fr_6.5rem_auto] sm:px-4",
        selected ? "bg-white/8" : "bg-transparent"
      )}
    >
      {/* Rank (#) */}
      <span className="hidden sm:block text-right font-mono text-[13px] tabular-nums text-[#737373]">
        {typeof rank === "number" ? rank : "—"}
      </span>

      {/* Multi-select Toggle */}
      <button
        type="button"
        onClick={() => onToggleSelect(skill)}
        aria-pressed={selected}
        aria-label={
          selected
            ? `Remove ${skill.name} from installer`
            : `Select ${skill.name} for CLI install`
        }
        className={cn(
          "pressable flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors duration-150",
          selected
            ? "border-[#ededed] bg-[#ededed] text-[#000000]"
            : "border-white/12 bg-transparent text-[#737373] hover:border-white/28 hover:text-[#ededed]"
        )}
      >
        <AppMorphIcon icon={selected ? Check : Plus} />
      </button>

      {/* Skill Name + Repository */}
      <div className="flex min-w-0 items-center gap-2.5">
        <SkillFavicon
          src={skill.faviconUrl}
          name={skill.name}
          sourceType={skill.sourceType}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <a
              href={skill.url}
              target="_blank"
              rel="noopener noreferrer"
              title={skill.name}
              className="truncate text-[14px] font-medium leading-5 text-[#ededed] hover:underline underline-offset-4"
            >
              {skill.name}
            </a>
            <span
              title={`${skill.sourceRepo}@${skill.skillSlug}`}
              className="truncate font-mono text-[12px] leading-4 text-[#737373]"
            >
              {skill.sourceRepo}
            </span>
          </div>
          {displayDescription && (
            <p
              title={displayDescription}
              className="mt-0.5 truncate text-[12px] leading-4 text-[#a1a1a1]"
            >
              {displayDescription}
            </p>
          )}
        </div>
      </div>

      {/* Installs Column (never truncated) */}
      <div className="hidden sm:flex items-center justify-end gap-1.5 font-mono text-[13px] tabular-nums text-[#ededed]">
        {skill.isOfficial && (
          <BadgeCheck
            className="h-3.5 w-3.5 shrink-0 text-[#a1a1a1]"
            strokeWidth={1.75}
            aria-label="Official skill"
          />
        )}
        <span className={hasInstalls ? "text-[#ededed]" : "text-[#737373]"}>
          {hasInstalls ? formatInstallsCompact(skill.installs as number) : "—"}
        </span>
      </div>

      {/* Actions */}
      <div className="flex shrink-0 items-center justify-end gap-1">
        {hasInstalls && (
          <span className="mr-1.5 flex items-center gap-1 font-mono text-[12px] tabular-nums text-[#a1a1a1] sm:hidden">
            {skill.isOfficial && (
              <BadgeCheck
                className="h-3.5 w-3.5 shrink-0 text-[#a1a1a1]"
                strokeWidth={1.75}
              />
            )}
            {formatInstallsCompact(skill.installs as number)}
          </span>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleCopySingleCommand}
          aria-label={`Copy install command for ${skill.name}`}
          className="h-8 gap-1.5 px-2 font-mono text-[12px] text-[#a1a1a1] hover:bg-white/8 hover:text-[#ededed]"
        >
          <AppMorphIcon
            icon={copiedSingle ? Check : Copy}
            className={copiedSingle ? "text-[#4cc38a]" : undefined}
          />
          <span className="hidden md:inline w-11 text-left">
            {copiedSingle ? "Copied" : "Copy"}
          </span>
        </Button>

        <a
          href={skill.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${skill.name} source`}
          className="pressable hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md text-[#737373] hover:bg-white/8 hover:text-[#ededed]"
        >
          <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
        </a>

        {mode === "explore" && onSaveToVault && (
          <Button
            type="button"
            variant={skill.isBookmarked ? "secondary" : "outline"}
            size="sm"
            disabled={savingVault || skill.isBookmarked}
            onClick={handleSaveToVault}
            className={cn(
              "h-8 min-w-18 gap-1.5 px-2.5 text-[12px]",
              skill.isBookmarked
                ? "border-white/12 bg-white/8 text-[#ededed]"
                : "border-white/12 bg-transparent text-[#ededed] hover:border-white/24 hover:bg-white/8"
            )}
          >
            <AppMorphIcon
              icon={skill.isBookmarked ? BookmarkCheck : Bookmark}
              className={skill.isBookmarked ? "text-[#4cc38a]" : undefined}
            />
            <span className="hidden sm:inline">
              {skill.isBookmarked ? "Saved" : "Save"}
            </span>
          </Button>
        )}

        {mode === "vault" && (
          <>
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(skill)}
                aria-label={
                  skill.isFavorite
                    ? `Unfavorite ${skill.name}`
                    : `Favorite ${skill.name}`
                }
                aria-pressed={Boolean(skill.isFavorite)}
                className={cn(
                  "pressable inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/8",
                  skill.isFavorite
                    ? "text-[#ededed]"
                    : "text-[#737373] hover:text-[#ededed]"
                )}
              >
                <AppMorphIcon
                  icon={Heart}
                  fill={skill.isFavorite ? "currentColor" : "none"}
                />
              </button>
            )}

            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(skill)}
                aria-label={`Edit ${skill.name}`}
                className="pressable inline-flex h-8 w-8 items-center justify-center rounded-md text-[#737373] hover:bg-white/8 hover:text-[#ededed]"
              >
                <Pencil className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}

            {onRequestDelete && (
              <button
                type="button"
                onClick={() => onRequestDelete(skill)}
                aria-label={`Delete ${skill.name}`}
                className="pressable inline-flex h-8 w-8 items-center justify-center rounded-md text-[#737373] hover:bg-[#e5484d]/15 hover:text-[#e5484d]"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
