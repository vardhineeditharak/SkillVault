"use client";

import * as React from "react";
import { X as CloseIcon } from "lucide-react";
import { Check, Copy, SlidersHorizontal, Terminal } from "lucide";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { AppMorphIcon } from "@/components/ui/morph-icon";
import {
  buildInstallCommand,
  type InstallableSkill,
  type ShellKind,
} from "@/lib/skills-cli";
import { SUPPORTED_AGENTS, type SupportedAgentId } from "@/lib/validation";
import { cn } from "@/lib/utils";

interface CliInstallerDockProps {
  selectedSkills: InstallableSkill[];
  onClearSelection: () => void;
  onRemoveSkill: (id: string) => void;
}

const pluralize = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

export function CliInstallerDock({
  selectedSkills,
  onClearSelection,
  onRemoveSkill,
}: CliInstallerDockProps) {
  const [globalInstall, setGlobalInstall] = React.useState(true);
  const [autoConfirm, setAutoConfirm] = React.useState(true);
  const [shell, setShell] = React.useState<ShellKind>("bash");
  const [agents, setAgents] = React.useState<SupportedAgentId[]>([]);
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const built = React.useMemo(
    () =>
      buildInstallCommand(selectedSkills, {
        global: globalInstall,
        yes: autoConfirm,
        agents,
        shell,
      }),
    [selectedSkills, globalInstall, autoConfirm, agents, shell]
  );

  function toggleAgent(id: SupportedAgentId) {
    setAgents((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleCopy() {
    if (!built.command) return;
    try {
      await navigator.clipboard.writeText(built.command);
      setCopied(true);
      toast.success("Copied Vercel Skills CLI command", {
        description: `${pluralize(built.totalSkills, "skill", "skills")} across ${pluralize(built.totalRepos, "repository", "repositories")}`,
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  }

  const visible = selectedSkills.length > 0;
  const activeFlagCount =
    (globalInstall ? 1 : 0) + (autoConfirm ? 1 : 0) + agents.length;

  return (
    <div
      data-visible={visible}
      aria-hidden={!visible}
      className="cli-dock fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:px-6"
    >
      <div className="mx-auto max-w-[1280px] rounded-xl border border-[#ededed]/[0.16] bg-[#19191b]/95 p-4 shadow-[0_16px_48px_rgba(0,0,0,0.48)] backdrop-blur-md">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#ededed]">
                <AppMorphIcon icon={Terminal} className="text-[#4cc38a]" />
                <span className="tabular-nums">
                  {pluralize(built.totalSkills, "skill", "skills")}
                </span>
                <span className="text-[#85858b]">/</span>
                <span className="tabular-nums text-[#a1a1a6]">
                  {pluralize(built.totalRepos, "repository", "repositories")}
                </span>
              </span>

              <div className="flex flex-wrap items-center gap-2">
                {selectedSkills.slice(0, 3).map((skill) => (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => onRemoveSkill(skill.id)}
                    title={`Remove ${skill.name}`}
                    className="pressable inline-flex max-w-[160px] items-center gap-2 rounded-md border border-[#ededed]/[0.1] bg-[#232325] px-2 py-1 font-mono text-[12px] leading-4 text-[#ededed] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
                  >
                    <span className="truncate">{skill.skillSlug}</span>
                    <CloseIcon className="h-4 w-4 shrink-0 text-[#85858b]" strokeWidth={1.5} />
                  </button>
                ))}
                {selectedSkills.length > 3 && (
                  <span className="font-mono text-[12px] tabular-nums text-[#85858b]">
                    +{selectedSkills.length - 3} more
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-[#ededed]/[0.08] bg-[#0f0f10] px-3 py-2">
              <span className="select-none font-mono text-[12px] text-[#85858b]">
                $
              </span>
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12px] leading-4 text-[#ededed]">
                {built.command}
              </code>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary" size="sm" className="h-9 gap-2">
                  <AppMorphIcon icon={SlidersHorizontal} />
                  <span>Flags</span>
                  {activeFlagCount > 0 && (
                    <span className="font-mono text-[12px] tabular-nums text-[#a1a1a6]">
                      {activeFlagCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 space-y-4">
                <div className="space-y-1">
                  <h4 className="text-[14px] font-medium text-[#ededed]">
                    Vercel Skills CLI options
                  </h4>
                  <p className="text-[13px] leading-5 text-[#a1a1a6]">
                    Configure flags for{" "}
                    <code className="font-mono text-[#ededed]">
                      npx skills add
                    </code>
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#ededed]/[0.08] bg-[#0f0f10] px-3 py-2 text-[13px] text-[#ededed]">
                    <span>
                      Global install (
                      <code className="font-mono text-[#a1a1a6]">-g</code>)
                    </span>
                    <input
                      type="checkbox"
                      checked={globalInstall}
                      onChange={(e) => setGlobalInstall(e.target.checked)}
                      className="h-4 w-4 accent-[#ededed]"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#ededed]/[0.08] bg-[#0f0f10] px-3 py-2 text-[13px] text-[#ededed]">
                    <span>
                      Skip prompts (
                      <code className="font-mono text-[#a1a1a6]">-y</code>)
                    </span>
                    <input
                      type="checkbox"
                      checked={autoConfirm}
                      onChange={(e) => setAutoConfirm(e.target.checked)}
                      className="h-4 w-4 accent-[#ededed]"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <span className="text-[12px] font-medium text-[#a1a1a6]">
                    Multi-repo chain operator
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(["bash", "powershell"] as const).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setShell(kind)}
                        className={cn(
                          "pressable rounded-lg border px-3 py-2 text-[13px] font-medium",
                          shell === kind
                            ? "border-[#ededed] bg-[#ededed] text-[#141415]"
                            : "border-[#ededed]/[0.08] bg-[#0f0f10] text-[#a1a1a6] hover-surface"
                        )}
                      >
                        {kind === "bash" ? "Bash / Zsh (&&)" : "PowerShell (;)"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[12px] font-medium text-[#a1a1a6]">
                    Target agents (optional{" "}
                    <code className="font-mono text-[#85858b]">-a</code>)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {SUPPORTED_AGENTS.map((agent) => {
                      const active = agents.includes(agent.id);
                      return (
                        <button
                          key={agent.id}
                          type="button"
                          onClick={() => toggleAgent(agent.id)}
                          className={cn(
                            "pressable rounded-md border px-2 py-1 text-[12px] font-normal leading-4",
                            active
                              ? "border-[#ededed] bg-[#ededed] font-medium text-[#141415]"
                              : "border-[#ededed]/[0.08] bg-[#0f0f10] text-[#a1a1a6] hover-surface"
                          )}
                        >
                          {agent.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearSelection}
              className="h-9 text-[#a1a1a6]"
            >
              Clear
            </Button>

            <Button
              type="button"
              onClick={handleCopy}
              className="h-9 min-w-[144px] justify-center"
            >
              <AppMorphIcon
                icon={copied ? Check : Copy}
                className="text-[#141415]"
              />
              <span>{copied ? "Copied command" : "Copy command"}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
