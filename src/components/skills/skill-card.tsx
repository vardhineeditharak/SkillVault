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

export interface DisplaySkill {
  id: string;
  url: string;
  name: string;
  description: string;
  sourceRepo: string;
  skillSlug: string;
  sourceType: "skills_sh" | "github" | "directory";
  faviconUrl: string | null;
  tags: string[];
  isFavorite?: boolean;
  notes?: string;
  libraryName?: string;
  isBookmarked?: boolean;
  installs?: number;
  isOfficial?: boolean;
}

interface SkillCardProps {
  skill: DisplaySkill;
  selected: boolean;
  mode: "explore" | "vault";
  onToggleSelect: (skill: DisplaySkill) => void;
  onSaveToVault?: (skill: DisplaySkill) => Promise<void>;
  onToggleFavorite?: (skill: DisplaySkill) => Promise<void>;
  onEdit?: (skill: DisplaySkill) => void;
  onRequestDelete?: (skill: DisplaySkill) => void;
}

const SOURCE_LABEL: Record<DisplaySkill["sourceType"], string> = {
  skills_sh: "skills.sh",
  github: "GitHub",
  directory: "Directory",
};

export function SkillCard({
  skill,
  selected,
  mode,
  onToggleSelect,
  onSaveToVault,
  onToggleFavorite,
  onEdit,
  onRequestDelete,
}: SkillCardProps) {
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

  const visibleTags = skill.tags.slice(0, 3);
  const overflowTagCount = Math.max(0, skill.tags.length - 3);
  const metaParts = [SOURCE_LABEL[skill.sourceType], ...visibleTags];
  if (typeof skill.installs === "number" && skill.installs > 0) {
    const formatted =
      skill.installs >= 1_000_000
        ? `${(skill.installs / 1_000_000).toFixed(skill.installs >= 10_000_000 ? 0 : 1)}M`
        : skill.installs >= 1_000
          ? `${(skill.installs / 1_000).toFixed(skill.installs >= 10_000 ? 0 : 1)}K`
          : String(skill.installs);
    metaParts.push(`${formatted} installs`);
  }
  const displayDescription =
    skill.description && skill.description.trim().length > 0
      ? skill.description.trim()
      : null;

  return (
    <article
      className={cn(
        "hover-card group flex flex-col justify-between rounded-lg border p-4",
        selected
          ? "border-white/28 bg-[#141414]"
          : "border-white/12 bg-[#0a0a0a]"
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <SkillFavicon
              src={skill.faviconUrl}
              name={skill.name}
              sourceType={skill.sourceType}
              className="mt-0.5 h-7 w-7"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h3
                  title={skill.name}
                  className="truncate text-[14px] font-medium leading-5 text-[#ededed]"
                >
                  {skill.name}
                </h3>
                {skill.isOfficial && (
                  <BadgeCheck
                    className="h-3.5 w-3.5 shrink-0 text-[#a1a1a1]"
                    strokeWidth={1.75}
                    aria-label="Official skill"
                  />
                )}
              </div>
              <p
                title={`${skill.sourceRepo}@${skill.skillSlug}`}
                className="mt-1 truncate font-mono text-[12px] leading-4 text-[#737373]"
              >
                {skill.sourceRepo}
              </p>
            </div>
          </div>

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
        </div>

        {displayDescription && (
          <p
            title={displayDescription}
            className="line-clamp-2 text-[13px] leading-5 text-[#a1a1a1]"
          >
            {displayDescription}
          </p>
        )}

        <p className="truncate font-mono text-[12px] tabular-nums leading-4 text-[#737373]">
          {metaParts.join(" · ")}
          {overflowTagCount > 0 ? ` +${overflowTagCount}` : ""}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCopySingleCommand}
            aria-label={`Copy install command for ${skill.name}`}
            className="h-8 gap-2 px-2 font-mono text-[12px] text-[#a1a1a6]"
          >
            <AppMorphIcon
              icon={copiedSingle ? Check : Copy}
              className={copiedSingle ? "text-[#4cc38a]" : undefined}
            />
            <span className="w-12 text-left">
              {copiedSingle ? "Copied" : "Copy"}
            </span>
          </Button>

          <a
            href={skill.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${skill.name} source link`}
            className="pressable inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[13px] text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed]"
          >
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">Source</span>
          </a>
        </div>

        <div className="flex items-center gap-1">
          {mode === "explore" && onSaveToVault && (
            <Button
              type="button"
              variant={skill.isBookmarked ? "secondary" : "ghost"}
              size="sm"
              disabled={savingVault || skill.isBookmarked}
              onClick={handleSaveToVault}
              className="h-8 gap-2 px-3 text-[13px]"
            >
              <AppMorphIcon
                icon={skill.isBookmarked ? BookmarkCheck : Bookmark}
                className={skill.isBookmarked ? "text-[#4cc38a]" : undefined}
              />
              <span>{skill.isBookmarked ? "Saved" : "Save"}</span>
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
                    "pressable inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#232325]",
                    skill.isFavorite
                      ? "text-[#ededed]"
                      : "text-[#85858b] hover:text-[#ededed]"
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
                  className="pressable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#85858b] hover:bg-[#232325] hover:text-[#ededed]"
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}

              {onRequestDelete && (
                <button
                  type="button"
                  onClick={() => onRequestDelete(skill)}
                  aria-label={`Delete ${skill.name}`}
                  className="pressable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#85858b] hover:bg-[#e5484d]/15 hover:text-[#e5484d]"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
