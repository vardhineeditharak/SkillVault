"use client";

import * as React from "react";
import { ArrowUpRight, Pencil, Trash2 } from "lucide-react";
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

export function SkillRow({
  skill,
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

  const metaParts = [SOURCE_LABEL[skill.sourceType], ...skill.tags.slice(0, 2)];
  if (typeof skill.installs === "number" && skill.installs > 0) {
    const formatted =
      skill.installs >= 1_000_000
        ? `${(skill.installs / 1_000_000).toFixed(skill.installs >= 10_000_000 ? 0 : 1)}M`
        : skill.installs >= 1_000
          ? `${(skill.installs / 1_000).toFixed(skill.installs >= 10_000 ? 0 : 1)}K`
          : String(skill.installs);
    metaParts.push(`${formatted} installs`);
  }
  const subtitle =
    skill.description ||
    (skill.sourceType === "skills_sh"
      ? skill.isOfficial
        ? "Official skill indexed from skills.sh"
        : "Indexed from skills.sh directory"
      : "No description provided");

  return (
    <div
      className={cn(
        "hover-row group flex flex-col gap-3 px-4 py-3 transition-colors duration-150 sm:flex-row sm:items-center sm:justify-between sm:gap-4",
        selected ? "bg-[#232325]/80" : "bg-transparent"
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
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
            "pressable mt-0.5 sm:mt-0 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150",
            selected
              ? "border-[#ededed] bg-[#ededed] text-[#141415]"
              : "border-[#ededed]/10 bg-[#141415] text-[#a1a1a6] hover:border-[#ededed]/24 hover:text-[#ededed]"
          )}
        >
          <AppMorphIcon icon={selected ? Check : Plus} />
        </button>

        <SkillFavicon
          src={skill.faviconUrl}
          name={skill.name}
          sourceType={skill.sourceType}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3
              title={skill.name}
              className="truncate text-[14px] font-medium leading-5 text-[#ededed]"
            >
              {skill.name}
            </h3>
            <span
              title={`${skill.sourceRepo}@${skill.skillSlug}`}
              className="truncate font-mono text-[12px] leading-4 text-[#85858b]"
            >
              {skill.sourceRepo}
              <span className="text-[#85858b]">@</span>
              <span className="text-[#a1a1a6]">{skill.skillSlug}</span>
            </span>
          </div>
          <p
            title={subtitle}
            className="mt-1 truncate text-[13px] leading-5 text-[#a1a1a6]"
          >
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 pl-11 sm:justify-end sm:pl-0">
        <span className="hidden xl:inline-block max-w-64 truncate font-mono text-[12px] leading-4 text-[#85858b]">
          {metaParts.join(" / ")}
        </span>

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
            aria-label={`Open ${skill.name} source`}
            className="pressable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed]"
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
              className="h-8 min-w-20 gap-2 px-3 text-[13px]"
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
    </div>
  );
}
