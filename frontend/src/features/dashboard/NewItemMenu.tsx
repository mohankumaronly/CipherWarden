/**
 * @file NewItemMenu.tsx
 * @description Dropdown action button to trigger creation of new Login or Card vault items.
 */

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Code, CreditCard, FileText, KeyRound } from "lucide-react";
import { Button } from "../../components/ui/Button";

interface NewItemMenuProps {
  onNewLogin: () => void;
  onNewCard: () => void;
  onNewNote?: () => void;
  onNewEnv?: () => void;
}

export function NewItemMenu({ onNewLogin, onNewCard, onNewNote, onNewEnv }: NewItemMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <Button
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="true"
        className="gap-1.5"
      >
        <span>New</span>
        <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </Button>

      {open && (
        <div className="absolute left-0 sm:left-auto sm:right-0 top-full z-30 mt-1 w-48 origin-top-left sm:origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl animate-fade-in dark:border-slate-800 dark:bg-slate-900">
          <button
            onClick={() => {
              setOpen(false);
              onNewLogin();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
            role="menuitem"
          >
            <KeyRound className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <span>New Login</span>
          </button>

          <button
            onClick={() => {
              setOpen(false);
              onNewCard();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
            role="menuitem"
          >
            <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>New Card</span>
          </button>

          <button
            onClick={() => {
              setOpen(false);
              onNewNote?.();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
            role="menuitem"
          >
            <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>New Note</span>
          </button>

          <button
            onClick={() => {
              setOpen(false);
              onNewEnv?.();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
            role="menuitem"
          >
            <Code className="h-4 w-4 text-purple-600 dark:text-purple-400" />
            <span>New Env</span>
          </button>
        </div>
      )}
    </div>
  );
}
