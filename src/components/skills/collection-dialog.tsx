"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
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
import type { VaultCollection } from "@/lib/vault-data";
import { cn } from "@/lib/utils";

const COLOR_SWATCHES = [
  "#4cc38a",
  "#60a5fa",
  "#d97706",
  "#a1a1a6",
  "#e5484d",
  "#ededed",
];

interface CollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCollection: VaultCollection | null;
  onSave: (
    data: { name: string; description: string; color: string },
    existingId?: string
  ) => Promise<void>;
}

function CollectionForm({
  editingCollection,
  onSave,
  onClose,
}: {
  editingCollection: VaultCollection | null;
  onSave: (
    data: { name: string; description: string; color: string },
    existingId?: string
  ) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = React.useState(editingCollection?.name ?? "");
  const [description, setDescription] = React.useState(
    editingCollection?.description ?? ""
  );
  const [color, setColor] = React.useState(
    editingCollection?.color ?? COLOR_SWATCHES[0]
  );
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSaving(true);
    try {
      await onSave(
        { name: name.trim(), description: description.trim(), color },
        editingCollection?.id
      );
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save collection"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label
          htmlFor="collection-name"
          className="text-[13px] font-medium text-[#a1a1a6]"
        >
          Collection name
        </label>
        <Input
          id="collection-name"
          placeholder="Next.js Production Stack"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={64}
          required
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="collection-description"
          className="text-[13px] font-medium text-[#a1a1a6]"
        >
          Description
        </label>
        <Textarea
          id="collection-description"
          placeholder="Motion, Postgres, and React guidelines"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={240}
          className="min-h-[64px]"
        />
      </div>

      <div className="space-y-2">
        <span className="text-[13px] font-medium text-[#a1a1a6]">Color</span>
        <div className="flex items-center gap-3 pt-1">
          {COLOR_SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={`Select color ${swatch}`}
              onClick={() => setColor(swatch)}
              className={cn(
                "pressable h-6 w-6 rounded-full transition-opacity duration-150",
                color === swatch
                  ? "opacity-100 ring-2 ring-[#ededed] ring-offset-2 ring-offset-[#19191b]"
                  : "opacity-70 hover:opacity-100"
              )}
              style={{ backgroundColor: swatch }}
            />
          ))}
        </div>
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
        <Button type="submit" disabled={saving || !name.trim()}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />}
          <span>
            {editingCollection ? "Save collection" : "Create collection"}
          </span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CollectionDialog({
  open,
  onOpenChange,
  editingCollection,
  onSave,
}: CollectionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editingCollection ? "Edit collection" : "New collection"}
          </DialogTitle>
          <DialogDescription>
            Group related skills by stack, workflow, or project
          </DialogDescription>
        </DialogHeader>

        {open && (
          <CollectionForm
            key={editingCollection?.id ?? "new-collection"}
            editingCollection={editingCollection}
            onSave={onSave}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
