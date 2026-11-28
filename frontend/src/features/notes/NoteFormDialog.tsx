/**
 * @file NoteFormDialog.tsx
 * @description Dialog form for creating and updating encrypted text notes in the vault.
 */

import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useVault } from "../../contexts/VaultContext";
import type { PlainVaultPayload } from "../../crypto/vaultKey";
import type { VaultNoteItem } from "../../types";

interface NoteFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: PlainVaultPayload) => Promise<void>;
  initial?: VaultNoteItem | null;
}

interface FormState {
  title: string;
  content: string;
  folderId: string;
}

const emptyState: FormState = {
  title: "",
  content: "",
  folderId: "",
};

/**
 * NoteFormDialog presents modal input controls to create or modify a secure plain text note.
 *
 * @param props.open - Whether the dialog is visible.
 * @param props.onClose - Callback invoked to dismiss the dialog.
 * @param props.onSubmit - Callback receiving the prepared PlainVaultPayload.
 * @param props.initial - Existing note record for editing, or null when creating.
 */
export function NoteFormDialog({
  open,
  onClose,
  onSubmit,
  initial,
}: NoteFormDialogProps) {
  const { folders, activeFilter } = useVault();
  const [form, setForm] = useState<FormState>(emptyState);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        title: initial.title,
        content: initial.content,
        folderId: initial.folderId ?? "",
      });
    } else {
      setForm({
        ...emptyState,
        folderId: activeFilter.kind === "folder" ? activeFilter.folderId : "",
      });
    }
    setError(null);
  }, [open, initial, activeFilter]);

  const update =
    (key: keyof FormState) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >
    ) => {
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

  const canSubmit =
    form.title.trim().length > 0 &&
    form.content.trim().length > 0 &&
    !saving;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      const payload: PlainVaultPayload = {
        type: "NOTE",
        title: form.title.trim(),
        content: form.content,
        folderId: form.folderId || null,
      };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save note");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? "Edit note" : "Add note"}
      description={
        initial
          ? "Update your secure note details below."
          : "Notes are encrypted with AES-256-GCM before leaving your browser."
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="note-form"
            loading={saving}
            disabled={!canSubmit}
          >
            {initial ? "Save changes" : "Add note"}
          </Button>
        </>
      }
    >
      <form
        id="note-form"
        onSubmit={handleSubmit}
        className="space-y-4 overflow-y-auto max-h-[calc(100vh-16rem)] pr-1"
      >
        <Input
          label="Title"
          placeholder="e.g. WiFi Passwords, Server Instructions"
          value={form.title}
          onChange={update("title")}
          autoFocus
          required
        />

        <div>
          <label
            htmlFor="note-folder"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Folder
          </label>
          <select
            id="note-folder"
            value={form.folderId}
            onChange={update("folderId")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">(No folder)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="note-content"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Content
          </label>
          <textarea
            id="note-content"
            value={form.content}
            onChange={update("content")}
            rows={10}
            placeholder="Type your secure note here…"
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
        )}
      </form>
    </Dialog>
  );
}
