/**
 * @file NoteRow.tsx
 * @description List item displaying an individual secure note with copy, edit, star, and delete actions.
 */

import { useState } from "react";
import { Check, Copy, FileText, Pencil, Star, Trash2 } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";
import { useVault } from "../../contexts/VaultContext";
import { QuickFolderMenu } from "../dashboard/QuickFolderMenu";
import type { VaultNoteItem } from "../../types";
import { formatRelativeTime } from "../../utils/format";

interface NoteRowProps {
  note: VaultNoteItem;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * NoteRow renders an encrypted note in a mobile-friendly stacked list row.
 *
 * @param props.note - Decrypted vault note record.
 * @param props.onEdit - Callback to open the edit dialog.
 * @param props.onDelete - Callback to open the delete confirmation dialog.
 */
export function NoteRow({ note, onEdit, onDelete }: NoteRowProps) {
  const { toggleFavorite } = useVault();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const preview = note.content
    ? note.content.length > 60
      ? `${note.content.slice(0, 60)}…`
      : note.content
    : "Empty note";

  const copyContent = async () => {
    try {
      await navigator.clipboard.writeText(note.content);
      setCopied(true);
      toast("Note copied", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Could not copy to clipboard", "error");
    }
  };

  return (
    <div className="group flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-brand-300 hover:shadow-md sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {/* Note Icon Container */}
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200 shadow-xs dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800">
          <FileText className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {note.title}
            </h3>
            <Badge tone="slate">Note</Badge>
          </div>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {preview}
          </p>
        </div>
      </div>

      <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
        <Badge tone="slate" className="hidden shrink-0 md:inline-flex">
          {formatRelativeTime(note.updatedAt)}
        </Badge>
        <div className="flex gap-1 ml-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleFavorite(note.id, !note.isFavorite)}
            aria-label={note.isFavorite ? "Unfavorite note" : "Favorite note"}
            title={note.isFavorite ? "Unfavorite note" : "Favorite note"}
          >
            <Star
              className={`h-4 w-4 ${
                note.isFavorite
                  ? "fill-yellow-500 text-yellow-500"
                  : "text-slate-400 hover:text-yellow-500"
              }`}
            />
          </Button>
          <QuickFolderMenu itemId={note.id} currentFolderId={note.folderId} />
          <Button
            variant="ghost"
            size="icon"
            onClick={copyContent}
            aria-label="Copy note content"
            title="Copy note content"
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
            aria-label="Edit note"
            title="Edit note"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            aria-label="Delete note"
            title="Delete note"
            className="text-slate-400 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
