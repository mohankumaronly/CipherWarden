/**
 * @file SettingsPage.tsx
 * @description Vault settings shell housing Import, Export, and danger zone management controls.
 */

import { useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Menu } from "lucide-react";
import { VaultLayout } from "../layouts/VaultLayout";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Input } from "../components/ui/Input";
import { useVault } from "../contexts/VaultContext";
import { useToast } from "../components/ui/Toast";
import type { PlainVaultPayload } from "../crypto/vaultKey";
import {
  exportAsJson,
  exportAsCsv,
  downloadFile,
} from "../features/export/exportUtils";
import {
  parseCipherWardenJson,
  parseChromeCsv,
} from "../features/import/importUtils";

/**
 * SettingsPage presents configuration sections for data backup export,
 * third-party password manager import, and vault management.
 */
export function SettingsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { credentials, folders, vaultId, addCredential, createFolder, wipeVault } = useVault();
  const { toast } = useToast();

  const [importStatus, setImportStatus] = useState<
    "idle" | "parsing" | "importing" | "done" | "error"
  >("idle");
  const [importError, setImportError] = useState<string | null>(null);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });

  // Wipe Vault state:
  const [wipeDialogOpen, setWipeDialogOpen] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState("");
  const [wiping, setWiping] = useState(false);

  const handleOpenWipeDialog = () => {
    setWipeConfirmText("");
    setWipeDialogOpen(true);
  };

  const handleCloseWipeDialog = () => {
    if (wiping) return;
    setWipeDialogOpen(false);
    setWipeConfirmText("");
  };

  const handleConfirmWipe = async () => {
    if (wipeConfirmText !== "WIPE" || wiping) return;
    setWiping(true);
    try {
      await wipeVault();
      toast("Vault wiped", "success");
      setWipeDialogOpen(false);
      setWipeConfirmText("");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to wipe vault", "error");
    } finally {
      setWiping(false);
    }
  };

  // JSON Export handler:
  const handleExportJson = () => {
    if (!vaultId) return;
    const content = exportAsJson(credentials, folders, vaultId);
    const date = new Date().toISOString().split("T")[0];
    downloadFile(`cipherwarden-backup-${date}.json`, content, "application/json");
  };

  // CSV Export handler:
  const handleExportCsv = () => {
    const content = exportAsCsv(credentials);
    const date = new Date().toISOString().split("T")[0];
    downloadFile(`cipherwarden-logins-${date}.csv`, content, "text/csv");
  };

  // Import handler:
  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus("parsing");
    setImportError(null);

    try {
      const raw = await file.text();
      const isJson = file.name.endsWith(".json");

      let items: Array<PlainVaultPayload & { folderName?: string }>;
      let folderNames: string[] = [];

      if (isJson) {
        const parsed = parseCipherWardenJson(raw);
        items = parsed.items;
        folderNames = parsed.folders;
        if (parsed.vaultId && vaultId && parsed.vaultId !== vaultId) {
          toast(
            "Notice: Backup vault ID differs from current vault. Restoring items into current vault.",
            "info"
          );
        }
      } else {
        items = parseChromeCsv(raw);
      }

      setImportStatus("importing");
      setImportProgress({ current: 0, total: items.length });

      // Import folders first (for JSON imports).
      const folderMap = new Map<string, string>();
      for (const folderName of folderNames) {
        const existing = folders.find((f) => f.name === folderName);
        if (existing) {
          folderMap.set(folderName, existing.id);
        } else {
          const created = await createFolder(folderName);
          folderMap.set(folderName, created.id);
        }
      }

      // Import each item.
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const folderId = item.folderName ? folderMap.get(item.folderName) : null;

        const payload: PlainVaultPayload = {
          ...item,
          folderId: folderId ?? null,
          title: item.title || `Imported Item ${i + 1}`,
        };

        await addCredential(payload);
        setImportProgress({ current: i + 1, total: items.length });
      }

      setImportStatus("done");
      toast(`Successfully imported ${items.length} items.`, "success");
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed");
      setImportStatus("error");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <VaultLayout sidebarOpen={sidebarOpen} onCloseSidebar={() => setSidebarOpen(false)}>
      <div className="flex flex-col min-h-full w-full min-w-0">
        {/* Mobile top bar */}
        <div className="md:hidden sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/80 p-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-2xs hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Open sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-slate-900 dark:text-white">Settings</span>
          <div className="w-9" />
        </div>

        <div className="p-8 max-w-3xl">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400 transition-colors mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Dashboard</span>
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage your vault data.
          </p>

          {/* Export Section */}
          <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Export Vault
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Download a backup of all your items.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="primary" onClick={handleExportJson}>
                Export as JSON
              </Button>
              <Button variant="outline" onClick={handleExportCsv}>
                Export as CSV (Logins only)
              </Button>
            </div>
            <p className="mt-2 text-xs text-amber-600">
              ⚠️ Exported files contain unencrypted plaintext. Store them
              securely and delete them after use.
            </p>
          </section>

          {/* Import Section */}
          <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Import Data
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Import from a CipherWarden JSON backup or standard Chrome/Edge CSV.
            </p>
            <div className="mt-4">
              <input
                type="file"
                accept=".json,.csv"
                onChange={handleFileSelected}
                disabled={importStatus === "parsing" || importStatus === "importing"}
                className="block w-full text-sm text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 disabled:opacity-50 disabled:cursor-not-allowed dark:file:bg-brand-950/40 dark:file:text-brand-300"
              />
            </div>

            {importStatus === "parsing" && (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                Parsing backup file…
              </p>
            )}

            {importStatus === "importing" && (
              <div className="mt-3 space-y-1.5">
                <p className="text-sm text-brand-600 font-medium dark:text-brand-400">
                  Importing {importProgress.current} / {importProgress.total} items…
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-brand-600 transition-all duration-200"
                    style={{
                      width: `${
                        importProgress.total > 0
                          ? (importProgress.current / importProgress.total) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {importStatus === "done" && (
              <p className="mt-3 text-sm text-emerald-600 font-medium dark:text-emerald-400">
                Imported {importProgress.total} items successfully.
              </p>
            )}

            {importStatus === "error" && importError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                {importError}
              </div>
            )}
          </section>

          {/* Danger Zone */}
          <section className="mt-8 border-t border-slate-200 pt-8 dark:border-slate-800">
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-6 dark:border-red-900/50 dark:bg-red-950/20">
              <h2 className="text-lg font-semibold text-red-600 dark:text-red-400">
                Danger Zone
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Delete all items from your vault.
              </p>
              <div className="mt-4">
                <Button variant="danger" onClick={handleOpenWipeDialog}>
                  Wipe Vault
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Wipe Vault Confirmation Dialog */}
      <Dialog
        open={wipeDialogOpen}
        onClose={handleCloseWipeDialog}
        title="Wipe Vault"
        description="This will permanently delete all items and folders. Type WIPE to confirm."
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={handleCloseWipeDialog}
              disabled={wiping}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={wipeConfirmText !== "WIPE"}
              loading={wiping}
              onClick={handleConfirmWipe}
            >
              Wipe Vault
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-red-600 dark:text-red-400 font-medium">
            Warning: This action is permanent and cannot be undone. All logins, cards, notes, env variables, and folders will be permanently deleted.
          </p>
          <Input
            label='Type "WIPE" to confirm'
            placeholder="WIPE"
            value={wipeConfirmText}
            onChange={(e) => setWipeConfirmText(e.target.value)}
            autoFocus
          />
        </div>
      </Dialog>
    </VaultLayout>
  );
}
