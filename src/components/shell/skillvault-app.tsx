"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FolderPlus,
  LogOut,
  Pencil,
  Search,
  Trash2,
  User as UserIcon,
  X as CloseIcon,
} from "lucide-react";
import {
  Bookmark,
  Check,
  Copy,
  Folder,
  FolderOpen,
  Globe,
  Heart,
  LayoutGrid,
  LayoutList,
  Menu,
  Plus,
  X,
} from "lucide";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { AppMorphIcon } from "@/components/ui/morph-icon";
import { GitHubIcon } from "@/components/ui/github-icon";
import { SkillVaultMark } from "@/components/ui/skillvault-mark";
import {
  AddSkillDialog,
  type SkillDraftInput,
} from "@/components/skills/add-skill-dialog";
import { CollectionDialog } from "@/components/skills/collection-dialog";
import { SkillCard, type DisplaySkill } from "@/components/skills/skill-card";
import { SkillRow } from "@/components/skills/skill-row";
import { CliInstallerDock } from "@/components/cli/cli-installer-dock";
import type { DatabaseHealthIssue } from "@/db";
import { signOut, startGitHubSignIn } from "@/lib/auth-client";
import type {
  CuratedSkillItem,
  DirectoryPageResult,
  LibrarySummary,
} from "@/lib/curated-libraries";
import { buildInstallCommand, type InstallableSkill } from "@/lib/skills-cli";
import type { VaultCollection, VaultSkill } from "@/lib/vault-data";
import { cn, maskEmail } from "@/lib/utils";

interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

interface SkillVaultAppProps {
  initialUser: SessionUser | null;
  initialDirectory: DirectoryPageResult;
  topLibraries: LibrarySummary[];
  initialVaultSkills: VaultSkill[];
  initialVaultCollections: VaultCollection[];
  dbConfigured: boolean;
  dbIssue?: DatabaseHealthIssue;
  githubOAuthConfigured: boolean;
  authBaseUrl: string;
}

type ActiveTab = "explore" | "vault";
type SourceFilter = "all" | "skills_sh" | "github" | "directory";
type ViewMode = "list" | "grid";

export function SkillVaultApp({
  initialUser,
  initialDirectory,
  topLibraries,
  initialVaultSkills,
  initialVaultCollections,
  dbConfigured,
  dbIssue,
  githubOAuthConfigured,
  authBaseUrl,
}: SkillVaultAppProps) {
  const [user] = React.useState<SessionUser | null>(initialUser);
  const [activeTab, setActiveTab] = React.useState<ActiveTab>(
    initialUser ? "vault" : "explore"
  );
  const [viewMode, setViewMode] = React.useState<ViewMode>("list");
  const [vaultSkills, setVaultSkills] =
    React.useState<VaultSkill[]>(initialVaultSkills);
  const [vaultCollections, setVaultCollections] = React.useState<
    VaultCollection[]
  >(initialVaultCollections);

  // Remote paginated skills.sh directory state
  const [directorySkills, setDirectorySkills] = React.useState<
    CuratedSkillItem[]
  >(initialDirectory.skills);
  const [directoryTotal, setDirectoryTotal] = React.useState(
    initialDirectory.total
  );
  const [directoryPage, setDirectoryPage] = React.useState(
    initialDirectory.page
  );
  const [directoryHasMore, setDirectoryHasMore] = React.useState(
    initialDirectory.hasMore
  );
  const [directoryLoading, setDirectoryLoading] = React.useState(false);
  const [directoryLoadingMore, setDirectoryLoadingMore] = React.useState(false);
  const [officialOnly, setOfficialOnly] = React.useState(false);
  const lastDirectoryKeyRef = React.useRef("||all|false");

  // Filters
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedLibrarySlug, setSelectedLibrarySlug] =
    React.useState<string>("all");
  const [selectedCollectionId, setSelectedCollectionId] =
    React.useState<string>("all");
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [sourceFilter, setSourceFilter] = React.useState<SourceFilter>("all");
  const [selectedTags, setSelectedTags] = React.useState<string[]>([]);

  // Hero Quick-Paste URL bar
  const [quickUrl, setQuickUrl] = React.useState("");
  const [prefillUrl, setPrefillUrl] = React.useState<string | undefined>(
    undefined
  );
  const [autoFetchModal, setAutoFetchModal] = React.useState(false);
  const [copiedHeroTerminal, setCopiedHeroTerminal] = React.useState(false);
  const heroCopyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // CLI Multi-skill selection
  const [selectedMap, setSelectedMap] = React.useState<
    Record<string, InstallableSkill>
  >({});

  // Dialogs & Drawers
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [skillDialogOpen, setSkillDialogOpen] = React.useState(false);
  const [editingSkill, setEditingSkill] = React.useState<VaultSkill | null>(
    null
  );
  const [collectionDialogOpen, setCollectionDialogOpen] = React.useState(false);
  const [editingCollection, setEditingCollection] =
    React.useState<VaultCollection | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<
    | { kind: "skill"; item: DisplaySkill }
    | { kind: "collection"; item: VaultCollection }
    | null
  >(null);
  const [deleting, setDeleting] = React.useState(false);

  const router = useRouter();
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    return () => {
      if (heroCopyTimerRef.current) clearTimeout(heroCopyTimerRef.current);
    };
  }, []);

  // Instant keyboard search focus (zero animation per frequency gate)
  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (!isInput && event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const bookmarkedKeys = React.useMemo(() => {
    const keys = new Set<string>();
    for (const skill of vaultSkills) {
      keys.add(`${skill.sourceRepo}::${skill.skillSlug}`);
    }
    return keys;
  }, [vaultSkills]);

  const exploreSkills = React.useMemo<DisplaySkill[]>(() => {
    return directorySkills.map((skill) => ({
      id: skill.id,
      url: skill.url,
      name: skill.name,
      description: skill.description,
      sourceRepo: skill.sourceRepo,
      skillSlug: skill.skillSlug,
      sourceType: skill.sourceType,
      faviconUrl: skill.faviconUrl,
      tags: skill.tags,
      libraryName: skill.libraryName,
      installs: skill.installs,
      isOfficial: skill.isOfficial,
      isBookmarked: bookmarkedKeys.has(
        `${skill.sourceRepo}::${skill.skillSlug}`
      ),
    }));
  }, [directorySkills, bookmarkedKeys]);

  // Debounced server-backed directory search & filtering across all 21K+ skills.sh skills
  React.useEffect(() => {
    if (activeTab !== "explore") return;

    const q = searchQuery.trim();
    const queryKey = `${q}||${selectedLibrarySlug}|${officialOnly}`;
    if (queryKey === lastDirectoryKeyRef.current) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setDirectoryLoading(true);
      try {
        const params = new URLSearchParams({
          page: "1",
          limit: "50",
        });
        if (q) params.set("q", q);
        if (selectedLibrarySlug !== "all") {
          params.set("library", selectedLibrarySlug);
        }
        if (officialOnly) params.set("official", "true");

        const res = await fetch(`/api/directory?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          toast.error("Search failed. Please try again.");
          return;
        }
        const data = (await res.json()) as DirectoryPageResult;
        lastDirectoryKeyRef.current = queryKey;
        setDirectorySkills(data.skills);
        setDirectoryTotal(data.total);
        setDirectoryPage(data.page);
        setDirectoryHasMore(data.hasMore);
      } catch (err) {
        if (!controller.signal.aborted && err instanceof Error && err.name !== "AbortError") {
          toast.error("Could not reach search endpoint");
        }
      } finally {
        if (!controller.signal.aborted) {
          setDirectoryLoading(false);
        }
      }
    }, q ? 180 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeTab, searchQuery, selectedLibrarySlug, officialOnly]);

  async function handleLoadMoreDirectory() {
    if (directoryLoadingMore || !directoryHasMore) return;
    setDirectoryLoadingMore(true);
    try {
      const nextPage = directoryPage + 1;
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: "50",
      });
      const q = searchQuery.trim();
      if (q) params.set("q", q);
      if (selectedLibrarySlug !== "all") {
        params.set("library", selectedLibrarySlug);
      }
      if (officialOnly) params.set("official", "true");

      const res = await fetch(`/api/directory?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load more skills");
      const data = (await res.json()) as DirectoryPageResult;
      setDirectorySkills((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        const merged = [...prev];
        for (const item of data.skills) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            merged.push(item);
          }
        }
        return merged;
      });
      setDirectoryTotal(data.total);
      setDirectoryPage(data.page);
      setDirectoryHasMore(data.hasMore);
    } catch {
      toast.error("Could not load more skills");
    } finally {
      setDirectoryLoadingMore(false);
    }
  }

  const vaultDisplaySkills = React.useMemo<DisplaySkill[]>(() => {
    return vaultSkills.map((skill) => ({
      id: skill.id,
      url: skill.url,
      name: skill.name,
      description: skill.description,
      sourceRepo: skill.sourceRepo,
      skillSlug: skill.skillSlug,
      sourceType: skill.sourceType,
      faviconUrl: skill.faviconUrl,
      tags: skill.tags,
      isFavorite: skill.isFavorite,
      notes: skill.notes,
      isBookmarked: true,
    }));
  }, [vaultSkills]);

  const availableTags = React.useMemo(() => {
    const source = activeTab === "explore" ? exploreSkills : vaultDisplaySkills;
    const counts = new Map<string, number>();
    for (const s of source) {
      for (const tag of s.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 16);
  }, [activeTab, exploreSkills, vaultDisplaySkills]);

  const filteredSkills = React.useMemo(() => {
    if (activeTab === "explore") {
      return exploreSkills;
    }

    const q = searchQuery.trim().toLowerCase();
    return vaultDisplaySkills.filter((skill) => {
      if (favoritesOnly && !skill.isFavorite) return false;
      if (selectedCollectionId !== "all") {
        const full = vaultSkills.find((v) => v.id === skill.id);
        if (!full || !full.collectionIds.includes(selectedCollectionId)) {
          return false;
        }
      }

      if (sourceFilter !== "all" && skill.sourceType !== sourceFilter) {
        return false;
      }

      if (
        selectedTags.length > 0 &&
        !selectedTags.every((t) => skill.tags.includes(t))
      ) {
        return false;
      }

      if (!q) return true;
      return (
        skill.name.toLowerCase().includes(q) ||
        skill.description.toLowerCase().includes(q) ||
        skill.sourceRepo.toLowerCase().includes(q) ||
        skill.skillSlug.toLowerCase().includes(q) ||
        skill.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [
    activeTab,
    exploreSkills,
    vaultDisplaySkills,
    favoritesOnly,
    selectedCollectionId,
    vaultSkills,
    sourceFilter,
    selectedTags,
    searchQuery,
  ]);

  const selectedList = React.useMemo(
    () => Object.values(selectedMap),
    [selectedMap]
  );

  React.useEffect(() => {
    document.body.dataset.dockOpen = selectedList.length > 0 ? "true" : "false";
    return () => {
      delete document.body.dataset.dockOpen;
    };
  }, [selectedList.length]);

  const heroPreviewBuilt = React.useMemo(() => {
    const source =
      selectedList.length > 0
        ? selectedList
        : [
            {
              id: "preview-1",
              name: "React Best Practices",
              sourceRepo: "vercel-labs/agent-skills",
              skillSlug: "react-best-practices",
            },
            {
              id: "preview-2",
              name: "Web Design Guidelines",
              sourceRepo: "vercel-labs/agent-skills",
              skillSlug: "web-design-guidelines",
            },
            {
              id: "preview-3",
              name: "Ask Sonner",
              sourceRepo: "emilkowalski/skills",
              skillSlug: "ask-sonner",
            },
          ];
    return buildInstallCommand(source, { yes: true });
  }, [selectedList]);

  function getSelectionKey(skill: { sourceRepo: string; skillSlug: string }) {
    return `${skill.sourceRepo}::${skill.skillSlug}`;
  }

  function handleToggleSelect(skill: DisplaySkill) {
    const key = getSelectionKey(skill);
    setSelectedMap((prev) => {
      if (prev[key]) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return {
        ...prev,
        [key]: {
          id: key,
          name: skill.name,
          sourceRepo: skill.sourceRepo,
          skillSlug: skill.skillSlug,
        },
      };
    });
  }

  const visibleSelectedCount = React.useMemo(() => {
    let count = 0;
    for (const skill of filteredSkills) {
      if (selectedMap[`${skill.sourceRepo}::${skill.skillSlug}`]) count += 1;
    }
    return count;
  }, [filteredSkills, selectedMap]);

  const allVisibleSelected =
    filteredSkills.length > 0 && visibleSelectedCount === filteredSkills.length;

  function handleToggleSelectAllVisible() {
    if (filteredSkills.length === 0) return;

    if (allVisibleSelected) {
      setSelectedMap((prev) => {
        const next = { ...prev };
        for (const skill of filteredSkills) {
          delete next[getSelectionKey(skill)];
        }
        return next;
      });
      toast.success(`Deselected ${filteredSkills.length} visible skills`);
      return;
    }

    setSelectedMap((prev) => {
      const next = { ...prev };
      for (const skill of filteredSkills) {
        const key = getSelectionKey(skill);
        next[key] = {
          id: key,
          name: skill.name,
          sourceRepo: skill.sourceRepo,
          skillSlug: skill.skillSlug,
        };
      }
      return next;
    });
    toast.success(`Selected ${filteredSkills.length} visible skills`);
  }

  function handleDeselectAll() {
    const count = selectedList.length;
    if (count === 0) return;
    setSelectedMap({});
    toast.success(`Deselected all ${count} skills`);
  }

  async function handleCopyHeroTerminal() {
    if (!heroPreviewBuilt.command) return;
    try {
      await navigator.clipboard.writeText(heroPreviewBuilt.command);
      setCopiedHeroTerminal(true);
      toast.success("Copied CLI command", {
        description: heroPreviewBuilt.command,
      });
      if (heroCopyTimerRef.current) clearTimeout(heroCopyTimerRef.current);
      heroCopyTimerRef.current = setTimeout(
        () => setCopiedHeroTerminal(false),
        1800
      );
    } catch {
      toast.error("Could not copy to clipboard");
    }
  }

  async function handleGitHubSignIn() {
    if (!dbConfigured || !githubOAuthConfigured || dbIssue) {
      router.push("/login");
      return;
    }
    const outcome = await startGitHubSignIn(authBaseUrl);
    if (outcome.error) {
      toast.error(outcome.error);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      setVaultSkills([]);
      setVaultCollections([]);
      // Full document navigation guarantees in-memory client state and cache clear on logout
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/";
    } catch {
      toast.error("Failed to sign out");
    }
  }

  function requireSignedInForVault(actionLabel: string): boolean {
    if (user) return true;
    toast.info(`Sign in with GitHub to ${actionLabel}`, {
      action: {
        label: "Sign in",
        onClick: () => {
          void handleGitHubSignIn();
        },
      },
    });
    return false;
  }

  function handleQuickInspectSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = quickUrl.trim();
    if (!requireSignedInForVault("inspect and bookmark skill URLs")) {
      return;
    }
    setEditingSkill(null);
    setPrefillUrl(trimmed || undefined);
    setAutoFetchModal(Boolean(trimmed));
    setSkillDialogOpen(true);
  }

  async function handleSaveSkill(draft: SkillDraftInput, existingId?: string) {
    const endpoint = existingId ? `/api/skills/${existingId}` : "/api/skills";
    const method = existingId ? "PATCH" : "POST";

    const response = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Failed to save bookmark.");
    }

    const saved = payload.skill as VaultSkill;
    const nextSkills = existingId
      ? vaultSkills.map((s) => (s.id === saved.id ? saved : s))
      : [saved, ...vaultSkills];
    setVaultSkills(nextSkills);
    recomputeCollectionCounts(nextSkills);
    setQuickUrl("");
    setActiveTab("vault");
    toast.success(
      existingId ? `Updated ${saved.name}` : `Bookmarked ${saved.name}`
    );
  }

  async function handleSaveCuratedToVault(skill: DisplaySkill) {
    if (!requireSignedInForVault("save skills to your personal vault")) return;

    const promise = (async () => {
      const response = await fetch("/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: skill.url,
          name: skill.name,
          description: skill.description,
          sourceRepo: skill.sourceRepo,
          skillSlug: skill.skillSlug,
          sourceType: skill.sourceType,
          faviconUrl: skill.faviconUrl,
          tags: skill.tags,
          isFavorite: false,
          notes: "",
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Could not bookmark skill.");
      }
      return payload.skill as VaultSkill;
    })();

    toast.promise(promise, {
      loading: `Saving ${skill.name}...`,
      success: (saved) => `Saved ${saved.name} to bookmarks`,
      error: (err) =>
        err instanceof Error ? err.message : "Failed to save bookmark",
    });

    try {
      const saved = await promise;
      setVaultSkills((prev) => [saved, ...prev]);
    } catch {
      // Toast already handles error
    }
  }

  async function handleToggleFavorite(skill: DisplaySkill) {
    const nextValue = !skill.isFavorite;
    setVaultSkills((prev) =>
      prev.map((s) =>
        s.id === skill.id ? { ...s, isFavorite: nextValue } : s
      )
    );

    const response = await fetch(`/api/skills/${skill.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: nextValue }),
    });
    if (!response.ok) {
      setVaultSkills((prev) =>
        prev.map((s) =>
          s.id === skill.id ? { ...s, isFavorite: !nextValue } : s
        )
      );
      toast.error("Failed to update favorite status");
    } else {
      toast.success(
        nextValue
          ? `Added ${skill.name} to favorites`
          : `Removed ${skill.name} from favorites`
      );
    }
  }

  function recomputeCollectionCounts(nextSkills: VaultSkill[]) {
    setVaultCollections((prev) =>
      prev.map((col) => ({
        ...col,
        skillCount: nextSkills.filter((s) => s.collectionIds.includes(col.id))
          .length,
      }))
    );
  }

  async function handleSaveCollection(
    data: { name: string; description: string; color: string },
    existingId?: string
  ) {
    const endpoint = existingId
      ? `/api/collections/${existingId}`
      : "/api/collections";
    const method = existingId ? "PATCH" : "POST";

    const response = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Failed to save collection.");
    }

    const col = payload.collection as VaultCollection;
    setVaultCollections((prev) =>
      existingId
        ? prev.map((c) => (c.id === col.id ? { ...c, ...col } : c))
        : [...prev, { ...col, skillCount: 0 }].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
    );
    toast.success(
      existingId
        ? `Updated collection "${col.name}"`
        : `Created collection "${col.name}"`
    );
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === "skill") {
        const res = await fetch(`/api/skills/${deleteTarget.item.id}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          throw new Error("Could not delete bookmark.");
        }
        const nextSkills = vaultSkills.filter(
          (s) => s.id !== deleteTarget.item.id
        );
        setVaultSkills(nextSkills);
        recomputeCollectionCounts(nextSkills);
        toast.success(`Removed "${deleteTarget.item.name}"`);
      } else {
        const res = await fetch(`/api/collections/${deleteTarget.item.id}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          throw new Error("Could not delete collection.");
        }
        setVaultCollections((prev) =>
          prev.filter((c) => c.id !== deleteTarget.item.id)
        );
        setVaultSkills((prev) =>
          prev.map((s) => ({
            ...s,
            collectionIds: s.collectionIds.filter(
              (cid) => cid !== deleteTarget.item.id
            ),
          }))
        );
        if (selectedCollectionId === deleteTarget.item.id) {
          setSelectedCollectionId("all");
        }
        toast.success(`Deleted collection "${deleteTarget.item.name}"`);
      }
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  function toggleTagFilter(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  const extraHeroRepoCount = Math.max(
    0,
    heroPreviewBuilt.perRepoCommands.length - 2
  );
  const visibleHeroCommands = heroPreviewBuilt.perRepoCommands.slice(0, 2);

  const sidebarContent = (
    <div className="flex h-full flex-col gap-6 overflow-y-auto overscroll-contain p-4">
      {/* Scope */}
      <div className="space-y-1">
        <p className="px-3 pb-2 text-[12px] font-medium text-[#85858b]">
          Directory
        </p>
        <button
          type="button"
          onClick={() => {
            setActiveTab("explore");
            setMobileMenuOpen(false);
          }}
          className={cn(
            "pressable flex h-9 w-full items-center justify-between rounded-lg px-3 text-[14px]",
            activeTab === "explore"
              ? "bg-[#232325] font-medium text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
              : "text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
          )}
        >
          <span className="flex items-center gap-2">
            <AppMorphIcon icon={Globe} />
            <span>Open libraries</span>
          </span>
          <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
            {initialDirectory.totalCatalogSkills.toLocaleString()}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("vault");
            setMobileMenuOpen(false);
          }}
          className={cn(
            "pressable flex h-9 w-full items-center justify-between rounded-lg px-3 text-[14px]",
            activeTab === "vault"
              ? "bg-[#232325] font-medium text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
              : "text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
          )}
        >
          <span className="flex items-center gap-2">
            <AppMorphIcon icon={Bookmark} />
            <span>My bookmarks</span>
          </span>
          <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
            {vaultSkills.length}
          </span>
        </button>
      </div>

      {/* Libraries filter */}
      {activeTab === "explore" && (
        <div className="space-y-1">
          <p className="px-3 pb-2 text-[12px] font-medium text-[#85858b]">
            skills.sh directory
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedLibrarySlug("all");
              setOfficialOnly(false);
              setMobileMenuOpen(false);
            }}
            className={cn(
              "pressable flex h-9 w-full items-center justify-between rounded-lg px-3 text-[13px]",
              selectedLibrarySlug === "all" && !officialOnly
                ? "bg-[#232325] font-medium text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
                : "text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
            )}
          >
            <span>All skills</span>
            <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
              {initialDirectory.totalCatalogSkills.toLocaleString()}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOfficialOnly((prev) => !prev);
              setMobileMenuOpen(false);
            }}
            className={cn(
              "pressable flex h-9 w-full items-center justify-between rounded-lg px-3 text-[13px]",
              officialOnly
                ? "bg-[#232325] font-medium text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
                : "text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
            )}
          >
            <span>Official only</span>
            <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
              {initialDirectory.totalOfficialSkills.toLocaleString()}
            </span>
          </button>
          <p className="px-3 pt-4 pb-2 text-[12px] font-medium text-[#85858b]">
            Top repositories
          </p>
          {topLibraries.map((lib) => (
            <button
              key={lib.id}
              type="button"
              onClick={() => {
                setSelectedLibrarySlug(lib.slug);
                setMobileMenuOpen(false);
              }}
              className={cn(
                "pressable flex h-9 w-full items-center justify-between gap-2 rounded-lg px-3 text-[13px]",
                selectedLibrarySlug === lib.slug
                  ? "bg-[#232325] font-medium text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
                  : "text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
              )}
            >
              <span className="truncate text-left">{lib.ownerRepo}</span>
              <span className="shrink-0 font-mono tabular-nums text-[12px] text-[#85858b]">
                {lib.skillCount}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Collections (Vault mode) */}
      {activeTab === "vault" && (
        <div className="space-y-1">
          <div className="flex items-center justify-between px-3 pb-2">
            <p className="text-[12px] font-medium text-[#85858b]">Collections</p>
            {user && (
              <button
                type="button"
                aria-label="Create collection"
                onClick={() => {
                  setEditingCollection(null);
                  setCollectionDialogOpen(true);
                }}
                className="pressable rounded-md p-1 text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed]"
              >
                <FolderPlus className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setFavoritesOnly(false);
              setSelectedCollectionId("all");
              setMobileMenuOpen(false);
            }}
            className={cn(
              "pressable flex h-9 w-full items-center justify-between rounded-lg px-3 text-[13px]",
              !favoritesOnly && selectedCollectionId === "all"
                ? "bg-[#232325] font-medium text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
                : "text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
            )}
          >
            <span className="flex items-center gap-2">
              <AppMorphIcon
                icon={selectedCollectionId === "all" ? FolderOpen : Folder}
              />
              <span>All bookmarks</span>
            </span>
            <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
              {vaultSkills.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFavoritesOnly((prev) => !prev);
              setSelectedCollectionId("all");
              setMobileMenuOpen(false);
            }}
            className={cn(
              "pressable flex h-9 w-full items-center justify-between rounded-lg px-3 text-[13px]",
              favoritesOnly
                ? "bg-[#232325] font-medium text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
                : "text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
            )}
          >
            <span className="flex items-center gap-2">
              <AppMorphIcon icon={Heart} />
              <span>Favorites</span>
            </span>
            <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
              {vaultSkills.filter((s) => s.isFavorite).length}
            </span>
          </button>

          {vaultCollections.map((col) => {
            const active = selectedCollectionId === col.id && !favoritesOnly;
            return (
              <div
                key={col.id}
                className={cn(
                  "group flex h-9 items-center justify-between gap-2 rounded-lg px-3 text-[13px]",
                  active
                    ? "bg-[#232325] font-medium text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
                    : "text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCollectionId(col.id);
                    setFavoritesOnly(false);
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: col.color }}
                  />
                  <span className="truncate">{col.name}</span>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
                    {col.skillCount}
                  </span>
                  <button
                    type="button"
                    aria-label={`Edit ${col.name}`}
                    onClick={() => {
                      setEditingCollection(col);
                      setCollectionDialogOpen(true);
                    }}
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 text-[#85858b] hover:text-[#ededed]"
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${col.name}`}
                    onClick={() =>
                      setDeleteTarget({ kind: "collection", item: col })
                    }
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 text-[#85858b] hover:text-[#e5484d]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Source & Tags filters (Vault mode) */}
      {activeTab === "vault" && (
        <>
          <div className="space-y-2">
            <p className="px-3 text-[12px] font-medium text-[#85858b]">Source</p>
            <div className="grid grid-cols-2 gap-2 px-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "skills_sh", label: "skills.sh" },
                  { id: "github", label: "GitHub" },
                  { id: "directory", label: "Directory" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSourceFilter(item.id)}
                  className={cn(
                    "pressable h-8 rounded-lg border px-2 text-[12px] font-medium",
                    sourceFilter === item.id
                      ? "border-[#ededed]/24 bg-[#232325] text-[#ededed] shadow-[inset_0_1px_0_rgba(237,237,237,0.08)]"
                      : "border-[#ededed]/8 bg-transparent text-[#a1a1a6] hover-surface"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {availableTags.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-3">
                <p className="text-[12px] font-medium text-[#85858b]">Tags</p>
                {selectedTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTags([])}
                    className="text-[12px] text-[#a1a1a6] underline underline-offset-4 hover:text-[#ededed]"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2 px-1">
                {availableTags.map(([tag, count]) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTagFilter(tag)}
                      className={cn(
                        "pressable inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[12px] leading-none",
                        active
                          ? "border-[#ededed]/24 bg-[#232325] font-medium text-[#ededed]"
                          : "border-[#ededed]/8 bg-transparent text-[#a1a1a6] hover-surface"
                      )}
                    >
                      <span>{tag}</span>
                      <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-[#000000] text-[#ededed]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/12 bg-[#000000]/95 backdrop-blur-sm pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto flex h-14 max-w-360 items-center justify-between gap-4 px-4 sm:px-8">
          <a
            href="#directory-main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[#ededed] focus:px-3 focus:py-2 focus:text-[12px] focus:font-medium focus:text-[#000000]"
          >
            Skip to content
          </a>

          <div className="flex items-center gap-6 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close filters" : "Open filters"}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/12 bg-[#0a0a0a] text-[#a1a1a1] lg:hidden"
              >
                <AppMorphIcon icon={mobileMenuOpen ? X : Menu} />
              </button>

              <Link
                href="/"
                className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none"
              >
                <SkillVaultMark
                  size={30}
                  className="h-4.5 w-6.5 sm:h-5 sm:w-7.5"
                />
                <span className="text-[#525252] select-none">/</span>
                <span className="truncate text-[16px] font-medium leading-none tracking-tight text-[#ededed]">
                  SkillVault
                </span>
              </Link>
            </div>

            <nav
              aria-label="Primary views"
              className="hidden md:flex items-center gap-1 h-14"
            >
              <button
                type="button"
                onClick={() => setActiveTab("explore")}
                className={cn(
                  "relative flex h-full items-center px-3 text-[14px] font-medium transition-colors duration-150",
                  activeTab === "explore"
                    ? "text-[#ededed]"
                    : "text-[#a1a1a6] hover:text-[#ededed]"
                )}
              >
                <span>Directory</span>
                {activeTab === "explore" && (
                  <span className="absolute inset-x-3 bottom-0 h-0.5 bg-[#ededed]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("vault")}
                className={cn(
                  "relative flex h-full items-center gap-2 px-3 text-[14px] font-medium transition-colors duration-150",
                  activeTab === "vault"
                    ? "text-[#ededed]"
                    : "text-[#a1a1a6] hover:text-[#ededed]"
                )}
              >
                <span>Bookmarks</span>
                <span className="font-mono tabular-nums text-[12px] text-[#85858b]">
                  {vaultSkills.length}
                </span>
                {activeTab === "vault" && (
                  <span className="absolute inset-x-3 bottom-0 h-0.5 bg-[#ededed]" />
                )}
              </button>
            </nav>
          </div>

          {/* Search */}
          <div className="relative hidden sm:block flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#85858b]"
              strokeWidth={1.5}
            />
            <Input
              ref={searchInputRef}
              type="search"
              placeholder="Search skills or repos"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && searchQuery) {
                  e.preventDefault();
                  setSearchQuery("");
                }
              }}
              className="h-9 border-white/12 bg-[#0a0a0a] pl-9 pr-14 text-[14px] [&::-webkit-search-cancel-button]:hidden"
              aria-label="Search skills"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery("");
                  searchInputRef.current?.focus();
                }}
                className="pressable absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded text-[#737373] hover:bg-white/10 hover:text-[#ededed]"
              >
                <CloseIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-white/12 bg-[#141414] px-1.5 py-0.5 font-mono text-[12px] leading-none text-[#a1a1a1]">
                ⌘K
              </kbd>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!requireSignedInForVault("bookmark custom skill URLs")) {
                  return;
                }
                setEditingSkill(null);
                setPrefillUrl(undefined);
                setAutoFetchModal(false);
                setSkillDialogOpen(true);
              }}
              className="h-9 gap-2"
            >
              <AppMorphIcon icon={Plus} />
              <span className="hidden sm:inline">Bookmark URL</span>
              <span className="sm:hidden">Add</span>
            </Button>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="pressable flex h-9 items-center gap-2 rounded-lg border border-[#ededed]/10 bg-[#19191b] px-3 text-[13px] font-medium text-[#ededed] hover-surface"
                  >
                    {user.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.image}
                        alt={user.name}
                        width={20}
                        height={20}
                        referrerPolicy="no-referrer"
                        className="h-5 w-5 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <UserIcon className="h-4 w-4 shrink-0 text-[#a1a1a6]" strokeWidth={1.5} />
                    )}
                    <span className="hidden md:inline max-w-30 truncate">
                      {user.name}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <div className="px-3 py-2">
                    <p className="truncate text-[13px] font-medium text-[#ededed]">
                      {user.name}
                    </p>
                    <p className="truncate font-mono text-[12px] text-[#85858b]">
                      {maskEmail(user.email)}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setActiveTab("vault")}>
                    <AppMorphIcon icon={Bookmark} />
                    <span>My bookmarks</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setEditingCollection(null);
                      setCollectionDialogOpen(true);
                    }}
                  >
                    <FolderPlus className="h-4 w-4" strokeWidth={1.5} />
                    <span>New collection</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleSignOut}
                    className="text-[#e5484d] focus:bg-[#e5484d]/15 focus:text-[#ededed]"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.5} />
                    <span>Sign out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleGitHubSignIn}
                className="h-9 gap-2"
              >
                <GitHubIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Sign in with GitHub</span>
                <span className="sm:hidden">GitHub</span>
              </Button>
            )}
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="border-t border-white/10 px-4 py-2 sm:hidden">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
              strokeWidth={1.5}
            />
            <Input
              type="search"
              placeholder="Search skills or repos"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && searchQuery) {
                  e.preventDefault();
                  setSearchQuery("");
                }
              }}
              className="h-9 border-white/12 bg-[#0a0a0a] pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
              aria-label="Search skills mobile"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="pressable absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded text-[#737373] hover:bg-white/10 hover:text-[#ededed]"
              >
                <CloseIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Band */}
      <section className="border-b border-white/12 bg-[#000000]">
        <div className="hero-enter mx-auto grid max-w-360 grid-cols-1 gap-8 px-4 py-12 sm:px-8 lg:grid-cols-12 lg:items-center lg:py-16">
          <div className="space-y-6 lg:col-span-7 min-w-0">
            <h1 className="text-[36px] font-medium leading-[1.06] tracking-tight text-[#ededed] sm:text-[44px] lg:text-[48px]">
              Bookmark agent skills and install them in one command
            </h1>

            <p className="max-w-xl text-[17px] font-normal leading-[1.55] text-[#a1a1a1]">
              Browse open libraries from skills.sh and GitHub, keep personal
              bookmarks in PostgreSQL, and combine selections across repositories
              into a single{" "}
              <code className="whitespace-nowrap font-mono text-[14px] text-[#ededed]">
                npx skills add
              </code>{" "}
              command.
            </p>

            {/* Quick-Paste URL Bookmark Bar */}
            <form
              onSubmit={handleQuickInspectSubmit}
              className="flex max-w-xl flex-col gap-2 sm:flex-row"
            >
              <Input
                type="url"
                value={quickUrl}
                onChange={(e) => setQuickUrl(e.target.value)}
                placeholder="https://skills.sh/owner/repo/skill"
                aria-label="Paste skill URL to bookmark"
                className="h-11 flex-1 border-white/12 bg-[#0a0a0a] font-mono text-[13px]"
              />
              <Button type="submit" size="lg" className="h-11 shrink-0 px-5">
                Inspect URL
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[#737373]">
              <span>
                <strong className="font-mono font-medium tabular-nums text-[#ededed]">
                  {initialDirectory.totalCatalogLibraries.toLocaleString()}
                </strong>{" "}
                repositories
              </span>
              <span>
                <strong className="font-mono font-medium tabular-nums text-[#ededed]">
                  {initialDirectory.totalCatalogSkills.toLocaleString()}
                </strong>{" "}
                skills from skills.sh
              </span>
              <span>
                <strong className="font-mono font-medium text-[#ededed]">
                  GitHub OAuth
                </strong>{" "}
                personal vault
              </span>
            </div>
          </div>

          {/* Interactive CLI Terminal Window */}
          <div className="lg:col-span-5 min-w-0">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#737373]">
              {selectedList.length > 0
                ? `Live selection (${heroPreviewBuilt.totalSkills} skills)`
                : "Try it now"}
            </p>
            <div className="overflow-hidden rounded-lg border border-white/12 bg-[#0a0a0a]">
              <div className="flex items-center justify-between border-b border-white/10 bg-[#0a0a0a] px-4 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      selectedList.length > 0 ? "bg-[#4cc38a]" : "bg-[#737373]"
                    )}
                  />
                  <span className="truncate font-mono text-[12px] text-[#a1a1a1]">
                    {selectedList.length > 0
                      ? `multi-repo command`
                      : "multi-repo install preview"}
                  </span>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyHeroTerminal}
                  className="h-8 gap-2 px-2 font-mono text-[12px] text-[#a1a1a6]"
                >
                  <AppMorphIcon
                    icon={copiedHeroTerminal ? Check : Copy}
                    className={copiedHeroTerminal ? "text-[#4cc38a]" : undefined}
                  />
                  <span className="w-12 text-left">
                    {copiedHeroTerminal ? "Copied" : "Copy"}
                  </span>
                </Button>
              </div>

              <div className="space-y-3 p-4 font-mono text-[12px] leading-5">
                {visibleHeroCommands.map((group, idx) => {
                  const previewSlugs = group.skillSlugs.slice(0, 3);
                  const hiddenSlugCount = Math.max(
                    0,
                    group.skillSlugs.length - previewSlugs.length
                  );
                  return (
                    <div key={group.sourceRepo} className="flex items-start gap-2">
                      <span className="select-none shrink-0 text-[#85858b]">
                        {idx === 0 ? "$" : "&&"}
                      </span>
                      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 text-[#a1a1a6]">
                        <span className="whitespace-nowrap">npx skills add</span>
                        <span className="whitespace-nowrap text-[#ededed]">
                          {group.sourceRepo}
                        </span>
                        {previewSlugs.map((slug) => (
                          <span
                            key={slug}
                            className="inline-block whitespace-nowrap text-[#a1a1a6]"
                          >
                            --skill <span className="text-[#ededed]">{slug}</span>
                          </span>
                        ))}
                        {hiddenSlugCount > 0 && (
                          <span className="whitespace-nowrap text-[#85858b]">
                            +{hiddenSlugCount} more
                          </span>
                        )}
                        <span className="whitespace-nowrap text-[#85858b]">
                          -y
                        </span>
                      </div>
                    </div>
                  );
                })}
                {extraHeroRepoCount > 0 && (
                  <p className="pl-5 text-[12px] text-[#85858b]">
                    + {extraHeroRepoCount} more{" "}
                    {extraHeroRepoCount === 1 ? "repository" : "repositories"} in
                    installer dock
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Directory / Vault Layout */}
      <div
        id="directory-main"
        className="mx-auto flex w-full max-w-360 flex-1"
      >
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-[#000000] lg:block">
          <div className="sticky top-14 h-[calc(100dvh-3.5rem)]">
            {sidebarContent}
          </div>
        </aside>

        {/* Mobile Drawer */}
        <div
          onClick={() => setMobileMenuOpen(false)}
          className={cn(
            "modal-overlay fixed inset-0 z-40 bg-black/80 lg:hidden",
            mobileMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        />
        <aside
          data-open={mobileMenuOpen}
          className="drawer-surface fixed inset-y-0 left-0 z-50 w-72 border-r border-white/12 bg-[#000000] lg:hidden"
        >
          <div className="flex h-14 items-center justify-between border-b border-[#ededed]/8 px-4">
            <span className="text-[14px] font-medium text-[#ededed]">
              Filters & collections
            </span>
            <button
              type="button"
              aria-label="Close drawer"
              onClick={() => setMobileMenuOpen(false)}
              className="pressable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]"
            >
              <CloseIcon className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
          {sidebarContent}
        </aside>

        {/* Directory Content */}
        <main className="min-w-0 flex-1 px-4 py-6 pb-32 sm:px-8">
          {(!dbConfigured || !githubOAuthConfigured || dbIssue) && (
            <div className="mb-6 rounded-xl border border-[#ededed]/8 bg-[#19191b] px-4 py-3 text-[13px] leading-5 text-[#a1a1a6]">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  {dbIssue === "unreachable" ? (
                    <>
                      Database unreachable: cannot resolve or connect to{" "}
                      <code className="font-mono text-[#ededed]">
                        DATABASE_URL
                      </code>
                      . Switch network DNS to{" "}
                      <code className="font-mono text-[#ededed]">8.8.8.8</code>{" "}
                      or run local Postgres with{" "}
                      <code className="font-mono text-[#ededed]">
                        docker compose up -d
                      </code>
                      .
                    </>
                  ) : dbIssue === "schema_missing" ? (
                    <>
                      Database connected, but auth and bookmark tables are
                      missing. Run{" "}
                      <code className="font-mono text-[#ededed]">
                        npm run db:push
                      </code>{" "}
                      and{" "}
                      <code className="font-mono text-[#ededed]">
                        npm run db:seed
                      </code>
                      .
                    </>
                  ) : (
                    <>
                      Local read-only mode is active. Set{" "}
                      <code className="font-mono text-[#ededed]">
                        DATABASE_URL
                      </code>
                      ,{" "}
                      <code className="font-mono text-[#ededed]">
                        GITHUB_CLIENT_ID
                      </code>
                      , and{" "}
                      <code className="font-mono text-[#ededed]">
                        GITHUB_CLIENT_SECRET
                      </code>{" "}
                      in{" "}
                      <code className="font-mono text-[#ededed]">.env.local</code>{" "}
                      to enable sign-in and personal bookmarks.
                    </>
                  )}
                </p>
                <Link
                  href="/login"
                  className="shrink-0 font-medium text-[#ededed] underline underline-offset-4 hover:text-white"
                >
                  Setup guide
                </Link>
              </div>
            </div>
          )}

          {/* Directory Toolbar */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline gap-3 min-w-0">
              <h2 className="truncate text-[18px] font-medium leading-6 text-[#ededed]">
                {activeTab === "explore"
                  ? "skills.sh directory"
                  : "Personal bookmarks"}
              </h2>
              <span className="shrink-0 font-mono text-[13px] tabular-nums text-[#85858b]">
                {activeTab === "explore"
                  ? `${directoryTotal.toLocaleString()} ${directoryTotal === 1 ? "skill" : "skills"}${directoryLoading ? " (updating)" : ""}`
                  : `${filteredSkills.length.toLocaleString()} ${filteredSkills.length === 1 ? "skill" : "skills"}`}
              </span>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[#ededed]/8 bg-[#19191b] p-1 md:hidden">
                <button
                  type="button"
                  onClick={() => setActiveTab("explore")}
                  className={cn(
                    "pressable rounded-md px-3 py-1 text-[13px] font-medium",
                    activeTab === "explore"
                      ? "bg-[#232325] text-[#ededed]"
                      : "text-[#a1a1a6]"
                  )}
                >
                  Directory
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("vault")}
                  className={cn(
                    "pressable rounded-md px-3 py-1 text-[13px] font-medium",
                    activeTab === "vault"
                      ? "bg-[#232325] text-[#ededed]"
                      : "text-[#a1a1a6]"
                  )}
                >
                  Bookmarks
                </button>
              </div>

              {filteredSkills.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleToggleSelectAllVisible}
                  className="h-8 text-[13px]"
                >
                  {allVisibleSelected ? "Deselect all" : "Select all"}
                </Button>
              )}

              {selectedList.length > 0 && !allVisibleSelected && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleDeselectAll}
                  className="h-8 text-[13px] text-[#a1a1a1] hover:text-[#ededed]"
                >
                  Deselect all ({selectedList.length})
                </Button>
              )}

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setViewMode((prev) => (prev === "list" ? "grid" : "list"))
                }
                aria-label={
                  viewMode === "list"
                    ? "Switch to grid view"
                    : "Switch to list view"
                }
                className="h-8 gap-2 text-[13px]"
              >
                <AppMorphIcon
                  icon={viewMode === "list" ? LayoutGrid : LayoutList}
                />
                <span>{viewMode === "list" ? "Grid" : "List"}</span>
              </Button>
            </div>
          </div>

          {/* Empty Vault / Unauthenticated CTA */}
          {activeTab === "vault" && !user ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#ededed]/14 bg-[#19191b] px-6 py-12 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#ededed]/8 bg-[#232325] text-[#ededed]">
                <GitHubIcon className="h-4 w-4" />
              </div>
              <h3 className="text-[16px] font-medium text-[#ededed]">
                Sign in with GitHub to save bookmarks
              </h3>
              <p className="mt-2 max-w-md text-[14px] leading-5 text-[#a1a1a6]">
                Keep personal skill bookmarks, collections, tags, and favorites
                synced to PostgreSQL across devices
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button type="button" onClick={handleGitHubSignIn}>
                  <GitHubIcon className="h-4 w-4" />
                  <span>Continue with GitHub</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setActiveTab("explore")}
                >
                  Open directory
                </Button>
              </div>
            </div>
          ) : filteredSkills.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#ededed]/14 bg-[#19191b] px-6 py-12 text-center">
              <AppMorphIcon
                icon={Bookmark}
                className="mb-3 text-[#85858b]"
              />
              <h3 className="text-[15px] font-medium text-[#ededed]">
                {activeTab === "vault" && vaultSkills.length === 0
                  ? "No bookmarked skills yet"
                  : "No skills match the active filters"}
              </h3>
              <p className="mt-1 max-w-md text-[13px] leading-5 text-[#a1a1a6]">
                {activeTab === "vault" && vaultSkills.length === 0
                  ? "Paste a skill URL above or save any skill from the open directory"
                  : "Reset the search query, tags, or collection filter"}
              </p>
              <div className="mt-4 flex gap-2">
                {activeTab === "vault" && vaultSkills.length === 0 ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setEditingSkill(null);
                        setPrefillUrl(undefined);
                        setAutoFetchModal(false);
                        setSkillDialogOpen(true);
                      }}
                    >
                      Bookmark URL
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveTab("explore")}
                    >
                      Open directory
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedTags([]);
                      setSourceFilter("all");
                      setFavoritesOnly(false);
                      setSelectedCollectionId("all");
                      setSelectedLibrarySlug("all");
                      setOfficialOnly(false);
                    }}
                  >
                    Reset filters
                  </Button>
                )}
              </div>
            </div>
          ) : viewMode === "list" ? (
            <div className="overflow-hidden border-t border-white/12 bg-[#000000]">
              <div className="hidden sm:grid sm:grid-cols-[2.5rem_2rem_1fr_6.5rem_auto] items-center gap-x-3 border-b border-white/12 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#737373]">
                <span className="text-right">#</span>
                <button
                  type="button"
                  onClick={handleToggleSelectAllVisible}
                  aria-label={
                    allVisibleSelected
                      ? "Deselect all visible skills"
                      : "Select all visible skills"
                  }
                  aria-pressed={allVisibleSelected}
                  className={cn(
                    "pressable flex h-6 w-6 items-center justify-center rounded border transition-colors duration-150",
                    allVisibleSelected
                      ? "border-[#ededed] bg-[#ededed] text-[#000000]"
                      : visibleSelectedCount > 0
                        ? "border-white/30 bg-white/12 text-[#ededed]"
                        : "border-white/12 bg-transparent text-[#737373] hover:border-white/28 hover:text-[#ededed]"
                  )}
                >
                  <AppMorphIcon
                    icon={
                      allVisibleSelected
                        ? Check
                        : visibleSelectedCount > 0
                          ? X
                          : Plus
                    }
                  />
                </button>
                <span>Skill</span>
                <span className="text-right">Installs</span>
                <span className="min-w-42 text-right">Actions</span>
              </div>
              <div className="divide-y divide-white/8 border-b border-white/12">
                {filteredSkills.map((skill, idx) => {
                  const key = getSelectionKey(skill);
                  return (
                    <SkillRow
                      key={skill.id}
                      skill={skill}
                      rank={idx + 1}
                      selected={Boolean(selectedMap[key])}
                      mode={activeTab}
                      onToggleSelect={handleToggleSelect}
                      onSaveToVault={
                        activeTab === "explore"
                          ? handleSaveCuratedToVault
                          : undefined
                      }
                      onToggleFavorite={
                        activeTab === "vault" ? handleToggleFavorite : undefined
                      }
                      onEdit={
                        activeTab === "vault"
                          ? (s) => {
                              const full = vaultSkills.find(
                                (v) => v.id === s.id
                              );
                              if (full) {
                                setEditingSkill(full);
                                setPrefillUrl(undefined);
                                setAutoFetchModal(false);
                                setSkillDialogOpen(true);
                              }
                            }
                          : undefined
                      }
                      onRequestDelete={
                        activeTab === "vault"
                          ? (s) => setDeleteTarget({ kind: "skill", item: s })
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredSkills.map((skill) => {
                const key = getSelectionKey(skill);
                return (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    selected={Boolean(selectedMap[key])}
                    mode={activeTab}
                    onToggleSelect={handleToggleSelect}
                    onSaveToVault={
                      activeTab === "explore"
                        ? handleSaveCuratedToVault
                        : undefined
                    }
                    onToggleFavorite={
                      activeTab === "vault" ? handleToggleFavorite : undefined
                    }
                    onEdit={
                      activeTab === "vault"
                        ? (s) => {
                            const full = vaultSkills.find((v) => v.id === s.id);
                            if (full) {
                              setEditingSkill(full);
                              setPrefillUrl(undefined);
                              setAutoFetchModal(false);
                              setSkillDialogOpen(true);
                            }
                          }
                        : undefined
                    }
                    onRequestDelete={
                      activeTab === "vault"
                        ? (s) => setDeleteTarget({ kind: "skill", item: s })
                        : undefined
                    }
                  />
                );
              })}
            </div>
          )}

          {activeTab === "explore" && filteredSkills.length > 0 && (
            <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-4 sm:flex-row">
              <p className="font-mono text-[12px] tabular-nums text-[#737373]">
                Showing {filteredSkills.length.toLocaleString()} of{" "}
                {directoryTotal.toLocaleString()} skills
              </p>
              {directoryHasMore && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={directoryLoadingMore}
                  onClick={handleLoadMoreDirectory}
                >
                  {directoryLoadingMore ? "Loading" : "Load 50 more"}
                </Button>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Multi-Skill Vercel CLI Installer Dock */}
      <CliInstallerDock
        selectedSkills={selectedList}
        onClearSelection={() => setSelectedMap({})}
        onRemoveSkill={(id) =>
          setSelectedMap((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          })
        }
      />

      {/* Add / Edit Skill Dialog */}
      <AddSkillDialog
        open={skillDialogOpen}
        onOpenChange={(open) => {
          setSkillDialogOpen(open);
          if (!open) {
            setPrefillUrl(undefined);
            setAutoFetchModal(false);
          }
        }}
        editingSkill={editingSkill}
        initialUrl={prefillUrl}
        autoFetchOnOpen={autoFetchModal}
        collections={vaultCollections}
        onSave={handleSaveSkill}
      />

      {/* Create / Edit Collection Dialog */}
      <CollectionDialog
        open={collectionDialogOpen}
        onOpenChange={setCollectionDialogOpen}
        editingCollection={editingCollection}
        onSave={handleSaveCollection}
      />

      {/* Accessible Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {deleteTarget?.kind === "collection"
                ? "Delete collection"
                : "Delete bookmarked skill"}
            </DialogTitle>
            <DialogDescription>
              {deleteTarget?.kind === "collection"
                ? `This removes the collection "${deleteTarget.item.name}". Your saved skills inside it remain in All bookmarks.`
                : `This permanently removes "${deleteTarget?.item.name}" from your personal bookmarks.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? "Deleting" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
