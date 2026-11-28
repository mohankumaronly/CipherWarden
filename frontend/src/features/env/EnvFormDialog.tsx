/**
 * @file EnvFormDialog.tsx
 * @description Dialog form for creating, editing, parsing, and downloading structured environment variables in the vault.
 */

import { useEffect, useState, type FormEvent } from "react";
import {
  Download,
  Eye,
  EyeOff,
  FileCode,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from "lucide-react";
import { Dialog } from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useVault } from "../../contexts/VaultContext";
import type { PlainVaultPayload } from "../../crypto/vaultKey";
import type { VaultEnvItem } from "../../types";
import {
  parseEnvFile,
  serializeEnv,
  type EnvEntry,
} from "./envSerializer";

interface EnvFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: PlainVaultPayload) => Promise<void>;
  initial?: VaultEnvItem | null;
}

interface FormState {
  title: string;
  environment: string;
  entries: EnvEntry[];
  folderId: string | null;
}

const emptyState: FormState = {
  title: "",
  environment: "",
  entries: [],
  folderId: null,
};

/**
 * EnvFormDialog provides interactive controls to manage structured environment
 * variable definitions, with key-value entries, secret masking, bulk .env parsing,
 * and plaintext export download.
 *
 * @param props.open - Whether the modal dialog is visible.
 * @param props.onClose - Callback to close the dialog.
 * @param props.onSubmit - Submission callback receiving encrypted PlainVaultPayload.
 * @param props.initial - Existing VaultEnvItem for editing, or null for creation.
 */
export function EnvFormDialog({
  open,
  onClose,
  onSubmit,
  initial,
}: EnvFormDialogProps) {
  const { folders, activeFilter } = useVault();
  const [form, setForm] = useState<FormState>(emptyState);
  const [revealedIndices, setRevealedIndices] = useState<Record<number, boolean>>({});
  const [pasteOpen, setPasteOpen] = useState(false);
  const [rawEnvText, setRawEnvText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      // oxlint-disable-next-line react/set-state-in-effect
      setForm({
        title: initial.title,
        environment: initial.environment || "",
        entries: Array.isArray(initial.entries)
          ? initial.entries.map((e) => ({
              key: e.key,
              value: e.value,
              isSecret: Boolean(e.isSecret),
            }))
          : [],
        folderId: initial.folderId ?? null,
      });
    } else {
      setForm({
        ...emptyState,
        folderId: activeFilter.kind === "folder" ? activeFilter.folderId : null,
      });
    }
    setRevealedIndices({});
    setPasteOpen(false);
    setRawEnvText("");
    setError(null);
  }, [open, initial, activeFilter]);

  const updateField =
    (key: keyof Omit<FormState, "entries">) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >
    ) => {
      setForm((prev) => ({
        ...prev,
        [key]: key === "folderId" ? e.target.value || null : e.target.value,
      }));
    };

  const handleAddRow = () => {
    setForm((prev) => ({
      ...prev,
      entries: [
        ...prev.entries,
        { key: "", value: "", isSecret: true },
      ],
    }));
  };

  const handleRemoveRow = (index: number) => {
    setForm((prev) => ({
      ...prev,
      entries: prev.entries.filter((_, i) => i !== index),
    }));
    setRevealedIndices((prev) => {
      const next: Record<number, boolean> = {};
      Object.entries(prev).forEach(([idxStr, val]) => {
        const idx = Number(idxStr);
        if (idx < index) next[idx] = val;
        else if (idx > index) next[idx - 1] = val;
      });
      return next;
    });
  };

  const handleEntryChange = (
    index: number,
    field: "key" | "value",
    val: string
  ) => {
    setForm((prev) => {
      const nextEntries = [...prev.entries];
      const entry = nextEntries[index];
      if (entry) {
        nextEntries[index] = { ...entry, [field]: val };
      }
      return { ...prev, entries: nextEntries };
    });
  };

  const handleToggleSecret = (index: number) => {
    setForm((prev) => {
      const nextEntries = [...prev.entries];
      const entry = nextEntries[index];
      if (entry) {
        nextEntries[index] = { ...entry, isSecret: !entry.isSecret };
      }
      return { ...prev, entries: nextEntries };
    });
  };

  const handleToggleReveal = (index: number) => {
    setRevealedIndices((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const handleParsePaste = () => {
    if (!rawEnvText.trim()) return;
    const parsed = parseEnvFile(rawEnvText);
    if (parsed.length > 0) {
      setForm((prev) => {
        const existingKeys = new Set(prev.entries.map((e) => e.key));
        const toAdd = parsed.filter((entry) => !existingKeys.has(entry.key));
        return {
          ...prev,
          entries: [...prev.entries, ...toAdd],
        };
      });
      setRawEnvText("");
      setPasteOpen(false);
    }
  };

  const handleDownload = () => {
    const serialized = serializeEnv(form.entries);
    const blob = new Blob([serialized], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${form.title.trim() || "env"}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const canSubmit = form.title.trim().length > 0 && !saving;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      const payload: PlainVaultPayload = {
        type: "ENV",
        title: form.title.trim(),
        environment: form.environment.trim(),
        entries: form.entries,
        folderId: form.folderId,
      };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save environment variables"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? "Edit environment variables" : "Add environment variables"}
      description={
        initial
          ? "Update your environment key-value pairs below."
          : "Environment variables are encrypted client-side with AES-256-GCM."
      }
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between">
          <div>
            {initial && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownload}
                className="gap-1.5"
                title="Download as .txt"
              >
                <Download className="h-4 w-4" />
                Download
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="env-form"
              loading={saving}
              disabled={!canSubmit}
            >
              {initial ? "Save changes" : "Add env"}
            </Button>
          </div>
        </div>
      }
    >
      <form
        id="env-form"
        onSubmit={handleSubmit}
        className="space-y-4 overflow-y-auto max-h-[calc(100vh-16rem)] pr-1"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Title"
            placeholder="e.g. Production API Keys"
            value={form.title}
            onChange={updateField("title")}
            autoFocus
            required
          />

          <Input
            label="Environment"
            placeholder="e.g. production, staging, development"
            value={form.environment}
            onChange={updateField("environment")}
          />
        </div>

        <div>
          <label
            htmlFor="env-folder"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Folder
          </label>
          <select
            id="env-folder"
            value={form.folderId ?? ""}
            onChange={updateField("folderId")}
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

        {/* Entries Header and Actions */}
        <div className="pt-2">
          <div className="flex items-center justify-between pb-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Variables ({form.entries.length})
            </label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPasteOpen((p) => !p)}
                className="gap-1.5 text-xs"
              >
                <FileCode className="h-3.5 w-3.5" />
                Paste from .env
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddRow}
                className="gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Row
              </Button>
            </div>
          </div>

          {/* Bulk Paste Area (Collapsible) */}
          {pasteOpen && (
            <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50/50 p-3 space-y-2 dark:border-brand-900/50 dark:bg-brand-950/20">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-brand-900 dark:text-brand-300">
                  Paste raw .env content
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Parses exports, comments, and quotes
                </span>
              </div>
              <textarea
                value={rawEnvText}
                onChange={(e) => setRawEnvText(e.target.value)}
                rows={5}
                placeholder={"API_KEY=secret_value\nPORT=3000\nexport DB_URL=\"postgres://...\""}
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPasteOpen(false);
                    setRawEnvText("");
                  }}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleParsePaste}
                  disabled={!rawEnvText.trim()}
                  className="text-xs"
                >
                  Parse
                </Button>
              </div>
            </div>
          )}

          {/* Entries Table/List */}
          {form.entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No environment variables yet. Click &quot;+ Add Row&quot; or &quot;Paste from .env&quot; above.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {form.entries.map((entry, index) => {
                const isRevealed = Boolean(revealedIndices[index]);
                return (
                  <div
                    key={index}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-1.5 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    {/* Key Input */}
                    <input
                      type="text"
                      placeholder="KEY"
                      value={entry.key}
                      onChange={(e) =>
                        handleEntryChange(index, "key", e.target.value)
                      }
                      className="h-9 w-1/3 min-w-0 rounded-md border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />

                    {/* Value Input with Eye Reveal for Secret */}
                    <div className="relative flex-1 min-w-0">
                      <input
                        type={
                          entry.isSecret && !isRevealed ? "password" : "text"
                        }
                        placeholder="value"
                        value={entry.value}
                        onChange={(e) =>
                          handleEntryChange(index, "value", e.target.value)
                        }
                        className={`h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${
                          entry.isSecret ? "pr-8" : ""
                        }`}
                      />
                      {entry.isSecret && (
                        <button
                          type="button"
                          onClick={() => handleToggleReveal(index)}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                          title={isRevealed ? "Hide value" : "Reveal value"}
                          aria-label={isRevealed ? "Hide value" : "Reveal value"}
                        >
                          {isRevealed ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Secret Toggle */}
                    <button
                      type="button"
                      onClick={() => handleToggleSecret(index)}
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-md border transition-colors ${
                        entry.isSecret
                          ? "border-purple-200 bg-purple-50 text-purple-600 hover:bg-purple-100 dark:border-purple-800 dark:bg-purple-950/40 dark:text-purple-400"
                          : "border-slate-200 bg-white text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:border-slate-700 dark:bg-slate-900"
                      }`}
                      title={
                        entry.isSecret
                          ? "Secret: masked by default"
                          : "Plain: unmasked"
                      }
                      aria-label={
                        entry.isSecret
                          ? "Secret: masked by default"
                          : "Plain: unmasked"
                      }
                    >
                      {entry.isSecret ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Unlock className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {/* Delete Row */}
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(index)}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-transparent text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:hover:border-red-900/50 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors"
                      title="Delete variable"
                      aria-label="Delete variable"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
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
