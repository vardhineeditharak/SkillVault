"use client";

import * as React from "react";
import { Globe, Loader2, Tag } from "lucide-react";
import { toast } from "sonner";
import { Check, Plus } from "lucide";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppMorphIcon } from "@/components/ui/morph-icon";
import { SkillFavicon } from "@/components/skills/skill-favicon";
import type { VaultCollection, VaultSkill } from "@/lib/vault-data";
import { cn } from "@/lib/utils";

export interface SkillDraftInput {
  url: string;
  name: string;
  description: string;
  sourceRepo: string;
  skillSlug: string;
  sourceType: "skills_sh" | "github" | "directory";
  faviconUrl: string | null;
  tags: string[];
  isFavorite: boolean;
  notes: string;
  collectionIds: string[];
}

interface AddSkillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingSkill: VaultSkill | null;
  initialUrl?: string;
  autoFetchOnOpen?: boolean;
  collections: VaultCollection[];
  onSave: (draft: SkillDraftInput, existingId?: string) => Promise<void>;
}

const EMPTY_DRAFT: SkillDraftInput = {
  url: "",
  name: "",
  description: "",
  sourceRepo: "",
  skillSlug: "",
  sourceType: "skills_sh",
  faviconUrl: null,
  tags: [],
  isFavorite: false,
  notes: "",
  collectionIds: [],
};

function initialDraftFromSkill(
  editingSkill: VaultSkill | null,
  initialUrl?: string
): SkillDraftInput {
  if (!editingSkill) {
    return initialUrl ? { ...EMPTY_DRAFT, url: initialUrl } : EMPTY_DRAFT;
  }
  return {
    url: editingSkill.url,
    name: editingSkill.name,
    description: editingSkill.description,
    sourceRepo: editingSkill.sourceRepo,
    skillSlug: editingSkill.skillSlug,
    sourceType: editingSkill.sourceType,
    faviconUrl: editingSkill.faviconUrl,
    tags: editingSkill.tags,
    isFavorite: editingSkill.isFavorite,
    notes: editingSkill.notes,
    collectionIds: editingSkill.collectionIds,
  };
}

function AddSkillForm({
  editingSkill,
  initialUrl,
  autoFetchOnOpen,
  collections,
  onSave,
  onClose,
}: {
  editingSkill: VaultSkill | null;
  initialUrl?: string;
  autoFetchOnOpen?: boolean;
  collections: VaultCollection[];
  onSave: (draft: SkillDraftInput, existingId?: string) => Promise<void>;
  onClose: () => void;
}) {
  const [draft, setDraft] = React.useState<SkillDraftInput>(() =>
    initialDraftFromSkill(editingSkill, initialUrl)
  );
  const [tagInput, setTagInput] = React.useState("");
  const [fetching, setFetching] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const didAutoFetchRef = React.useRef(false);

  const runFetchMetadata = React.useCallback(async (targetUrl: string) => {
    const trimmedUrl = targetUrl.trim();
    if (!trimmedUrl) {
      setErrorMessage("Enter an https:// skill URL first");
      return;
    }

    setErrorMessage(null);
    setFetching(true);

    const requestPromise = (async () => {
      const response = await fetch("/api/metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmedUrl }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Unable to fetch URL metadata.");
      }
      return payload.metadata as {
        url: string;
        name: string;
        description: string;
        sourceRepo: string;
        skillSlug: string;
        sourceType: "skills_sh" | "github" | "directory";
        faviconUrl: string | null;
        fetchedFromRemote: boolean;
      };
    })();

    toast.promise(requestPromise, {
      loading: "Inspecting skill URL...",
      success: (meta) =>
        meta.fetchedFromRemote
          ? `Fetched metadata for ${meta.name}`
          : `Parsed ${meta.sourceRepo} from URL`,
      error: (err) =>
        err instanceof Error ? err.message : "Failed to inspect URL",
    });

    try {
      const meta = await requestPromise;
      setDraft((prev) => ({
        ...prev,
        url: meta.url,
        name: meta.name || prev.name,
        description: meta.description || prev.description,
        sourceRepo: meta.sourceRepo || prev.sourceRepo,
        skillSlug: meta.skillSlug || prev.skillSlug,
        sourceType: meta.sourceType,
        faviconUrl: meta.faviconUrl || prev.faviconUrl,
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to fetch URL metadata."
      );
    } finally {
      setFetching(false);
    }
  }, []);

  React.useEffect(() => {
    if (
      autoFetchOnOpen &&
      !editingSkill &&
      initialUrl &&
      !didAutoFetchRef.current
    ) {
      didAutoFetchRef.current = true;
      void runFetchMetadata(initialUrl);
    }
  }, [autoFetchOnOpen, editingSkill, initialUrl, runFetchMetadata]);

  function handleAddTag() {
    const cleaned = tagInput.trim().toLowerCase();
    if (!cleaned) return;
    if (draft.tags.length >= 12) {
      toast.warning("Maximum 12 tags per skill");
      return;
    }
    if (!draft.tags.includes(cleaned)) {
      setDraft((prev) => ({ ...prev, tags: [...prev.tags, cleaned] }));
    }
    setTagInput("");
  }

  function handleRemoveTag(tag: string) {
    setDraft((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tag),
    }));
  }

  function toggleCollection(collectionId: string) {
    setDraft((prev) => {
      const exists = prev.collectionIds.includes(collectionId);
      return {
        ...prev,
        collectionIds: exists
          ? prev.collectionIds.filter((id) => id !== collectionId)
          : [...prev.collectionIds, collectionId],
      };
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSaving(true);
    try {
      await onSave(draft, editingSkill?.id);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save bookmark."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label
          htmlFor="skill-url"
          className="text-[13px] font-medium text-[#a1a1a6]"
        >
          Skill URL
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="skill-url"
            type="url"
            placeholder="https://skills.sh/vercel-labs/agent-skills/react-best-practices"
            value={draft.url}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, url: e.target.value }))
            }
            required
            className="flex-1 font-mono text-[13px]"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => void runFetchMetadata(draft.url)}
            disabled={fetching || !draft.url.trim()}
            className="shrink-0 min-w-[144px]"
          >
            {fetching ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Globe className="h-4 w-4 text-[#a1a1a6]" strokeWidth={1.5} />
            )}
            <span>{fetching ? "Fetching" : "Fetch metadata"}</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="skill-name"
            className="text-[13px] font-medium text-[#a1a1a6]"
          >
            Skill name
          </label>
          <Input
            id="skill-name"
            placeholder="React Best Practices"
            value={draft.name}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, name: e.target.value }))
            }
            maxLength={120}
            required
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="skill-source-type"
            className="text-[13px] font-medium text-[#a1a1a6]"
          >
            Source type
          </label>
          <select
            id="skill-source-type"
            value={draft.sourceType}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                sourceType: e.target.value as
                  | "skills_sh"
                  | "github"
                  | "directory",
              }))
            }
            className="flex h-9 w-full rounded-lg border border-[#ededed]/[0.1] bg-[#19191b] px-3 py-2 text-[14px] text-[#ededed] focus-visible:border-[#ededed]/35 focus-visible:bg-[#232325] focus-visible:outline-none"
          >
            <option value="skills_sh">skills.sh</option>
            <option value="github">GitHub</option>
            <option value="directory">Skill Directory</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="skill-repo"
            className="text-[13px] font-medium text-[#a1a1a6]"
          >
            Source repository (owner/repo)
          </label>
          <Input
            id="skill-repo"
            placeholder="vercel-labs/agent-skills"
            value={draft.sourceRepo}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, sourceRepo: e.target.value }))
            }
            className="font-mono text-[13px]"
            required
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="skill-slug"
            className="text-[13px] font-medium text-[#a1a1a6]"
          >
            CLI skill slug (--skill)
          </label>
          <Input
            id="skill-slug"
            placeholder="react-best-practices"
            value={draft.skillSlug}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, skillSlug: e.target.value }))
            }
            className="font-mono text-[13px]"
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="skill-description"
          className="text-[13px] font-medium text-[#a1a1a6]"
        >
          Description
        </label>
        <Textarea
          id="skill-description"
          placeholder="Summary of what this agent skill teaches"
          value={draft.description}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, description: e.target.value }))
          }
          maxLength={500}
          className="min-h-[72px]"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="skill-favicon"
          className="text-[13px] font-medium text-[#a1a1a6]"
        >
          Favicon or repository avatar URL
        </label>
        <div className="flex items-center gap-3">
          <SkillFavicon
            src={draft.faviconUrl}
            name={draft.name || "Skill"}
            sourceType={draft.sourceType}
          />
          <Input
            id="skill-favicon"
            type="url"
            placeholder="https://github.com/vercel-labs.png?size=64"
            value={draft.faviconUrl ?? ""}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                faviconUrl: e.target.value.trim() || null,
              }))
            }
            className="font-mono text-[13px]"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="skill-tags"
          className="text-[13px] font-medium text-[#a1a1a6]"
        >
          Tags
        </label>
        <div className="flex gap-2">
          <Input
            id="skill-tags"
            placeholder="react, nextjs, postgres"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                handleAddTag();
              }
            }}
          />
          <Button
            type="button"
            variant="secondary"
            onClick={handleAddTag}
            className="shrink-0 gap-2"
          >
            <Tag className="h-4 w-4" strokeWidth={1.5} />
            <span>Add</span>
          </Button>
        </div>
        {draft.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {draft.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleRemoveTag(tag)}
                className="pressable inline-flex items-center gap-2 rounded-md border border-[#ededed]/[0.1] bg-[#232325] px-2 py-1 font-mono text-[12px] text-[#ededed] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
              >
                <span>{tag}</span>
                <span aria-hidden className="text-[#85858b]">
                  ×
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {collections.length > 0 && (
        <div className="space-y-2">
          <span className="text-[13px] font-medium text-[#a1a1a6]">
            Collections
          </span>
          <div className="flex flex-wrap gap-2">
            {collections.map((col) => {
              const active = draft.collectionIds.includes(col.id);
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => toggleCollection(col.id)}
                  className={cn(
                    "pressable inline-flex items-center gap-2 rounded-lg border px-3 py-1 text-[13px] font-medium",
                    active
                      ? "border-[#ededed]/30 bg-[#232325] text-[#ededed]"
                      : "border-[#ededed]/[0.08] bg-[#0f0f10] text-[#a1a1a6] hover-surface"
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: col.color }}
                  />
                  <span className="max-w-[160px] truncate">{col.name}</span>
                  <AppMorphIcon
                    icon={active ? Check : Plus}
                    className="shrink-0"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <label
          htmlFor="skill-notes"
          className="text-[13px] font-medium text-[#a1a1a6]"
        >
          Personal notes
        </label>
        <Textarea
          id="skill-notes"
          placeholder="Usage notes or compatible agents"
          value={draft.notes}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, notes: e.target.value }))
          }
          maxLength={2000}
          className="min-h-[64px]"
        />
      </div>

      <div className="min-h-[20px]">
        {errorMessage && (
          <p className="text-[13px] text-[#e5484d]" role="alert">
            {errorMessage}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />}
          <span>{editingSkill ? "Save changes" : "Save bookmark"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AddSkillDialog({
  open,
  onOpenChange,
  editingSkill,
  initialUrl,
  autoFetchOnOpen,
  collections,
  onSave,
}: AddSkillDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingSkill ? "Edit bookmarked skill" : "Bookmark agent skill"}
          </DialogTitle>
          <DialogDescription>
            Paste a URL from skills.sh, GitHub, or any skill directory to load
            its metadata, then adjust any field manually.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <AddSkillForm
            key={editingSkill?.id ?? `new-${initialUrl ?? ""}`}
            editingSkill={editingSkill}
            initialUrl={initialUrl}
            autoFetchOnOpen={autoFetchOnOpen}
            collections={collections}
            onSave={onSave}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
