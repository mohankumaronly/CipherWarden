/**
 * @file EnvRow.tsx
 * @description List item displaying an individual environment variable item with quick copy, edit, star, and delete actions.
 */

import { useState } from "react";
import { Check, Code, Copy, Pencil, Star, Trash2 } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";
import { useVault } from "../../contexts/VaultContext";
import { QuickFolderMenu } from "../dashboard/QuickFolderMenu";
import type { VaultEnvItem } from "../../types";
import { formatRelativeTime } from "../../utils/format";
import { serializeEnv } from "./envSerializer";

interface EnvRowProps {
  env: VaultEnvItem;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * EnvRow renders an encrypted environment variable record in a mobile-friendly stacked list row.
 *
 * @param props.env - Decrypted vault environment item.
 * @param props.onEdit - Callback to open the edit dialog.
 * @param props.onDelete - Callback to open the delete confirmation dialog.
 */
export function EnvRow({ env, onEdit, onDelete }: EnvRowProps) {
  const { toggleFavorite } = useVault();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const entryCount = env.entries?.length ?? 0;
  const subtitle = env.environment
    ? `${env.environment} · ${entryCount} ${entryCount === 1 ? "entry" : "entries"}`
    : `${entryCount} ${entryCount === 1 ? "entry" : "entries"}`;

  const copyAll = async () => {
    try {
      const text = serializeEnv(env.entries ?? []);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast("Environment copied", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Could not copy to clipboard", "error");
    }
  };

  return (
    <div className="group flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-brand-300 hover:shadow-md sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {/* Code Icon Container */}
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-purple-50 text-purple-600 border border-purple-200 shadow-xs dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800">
          <Code className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {env.title}
            </h3>
            <Badge tone="slate">Env</Badge>
          </div>
          <p className="truncate text-xs font-mono text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
        <Badge tone="slate" className="hidden shrink-0 md:inline-flex">
          {formatRelativeTime(env.updatedAt)}
        </Badge>
        <div className="flex gap-1 ml-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleFavorite(env.id, !env.isFavorite)}
            aria-label={env.isFavorite ? "Unfavorite env" : "Favorite env"}
            title={env.isFavorite ? "Unfavorite env" : "Favorite env"}
          >
            <Star
              className={`h-4 w-4 ${
                env.isFavorite
                  ? "fill-yellow-500 text-yellow-500"
                  : "text-slate-400 hover:text-yellow-500"
              }`}
            />
          </Button>
          <QuickFolderMenu itemId={env.id} currentFolderId={env.folderId} />
          <Button
            variant="ghost"
            size="icon"
            onClick={copyAll}
            aria-label="Copy all as .env"
            title="Copy all as .env"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onEdit}
            aria-label="Edit env"
            title="Edit env"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            aria-label="Delete env"
            title="Delete env"
            className="text-slate-400 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
