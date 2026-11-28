/**
 * @file exportUtils.ts
 * @description Client-side export utilities for creating and downloading JSON and CSV backups of vault data.
 */

import type { VaultFolder, VaultItem, VaultLoginItem } from "../../types";

/**
 * Serialized JSON export structure for portable vault backups.
 */
export interface VaultBackupJson {
  version: number;
  exportedAt: string;
  vaultId: string;
  items: Array<Record<string, unknown>>;
  folders: Array<{ name: string }>;
}

/**
 * Escapes an individual CSV field according to RFC 4180 standards.
 * Wraps fields in double quotes if they contain commas, double quotes, or newlines,
 * doubling any internal double quotes.
 *
 * @param value - Raw field value.
 * @returns Escaped CSV field string.
 */
function escapeCsvField(value?: string | null): string {
  if (value === null || value === undefined) {
    return "";
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports the entire vault as a formatted JSON backup string.
 * Folder IDs are resolved to folder names for portability across vaults and instances.
 *
 * @param items - All decrypted vault items currently loaded in memory.
 * @param folders - User organizational folders list.
 * @param vaultId - Unique identifier of the current vault.
 * @returns Formatted JSON string backup.
 */
export function exportAsJson(
  items: VaultItem[],
  folders: VaultFolder[],
  vaultId: string
): string {
  const folderMap = new Map<string, string>();
  folders.forEach((f) => {
    folderMap.set(f.id, f.name);
  });

  const exportItems = items.map((item) => {
    const folderName = item.folderId ? folderMap.get(item.folderId) ?? null : null;

    switch (item.type) {
      case "LOGIN":
        return {
          type: "LOGIN",
          title: item.title,
          username: item.username,
          password: item.password,
          url: item.url ?? undefined,
          notes: item.notes ?? undefined,
          folderName,
        };
      case "CARD":
        return {
          type: "CARD",
          title: item.title,
          cardholderName: item.cardholderName,
          cardNumber: item.cardNumber,
          expiry: item.expiry,
          cvv: item.cvv,
          notes: item.notes ?? undefined,
          folderName,
        };
      case "NOTE":
        return {
          type: "NOTE",
          title: item.title,
          content: item.content,
          notes: item.notes ?? undefined,
          folderName,
        };
      case "ENV":
        return {
          type: "ENV",
          title: item.title,
          environment: item.environment,
          entries: Array.isArray(item.entries)
            ? item.entries.map((e) => ({
                key: e.key,
                value: e.value,
                isSecret: Boolean(e.isSecret),
              }))
            : [],
          notes: item.notes ?? undefined,
          folderName,
        };
      default:
        return {
          ...(item as Record<string, unknown>),
          folderName,
        };
    }
  });

  const payload: VaultBackupJson = {
    version: 1,
    exportedAt: new Date().toISOString(),
    vaultId,
    items: exportItems,
    folders: folders.map((f) => ({ name: f.name })),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Exports decrypted vault login credentials as standard CSV.
 * Only LOGIN items are included (Cards, Notes, and Env variables are omitted).
 *
 * Headers: name,url,username,password,notes
 *
 * @param items - Decrypted vault items.
 * @returns Formatted CSV file content.
 */
export function exportAsCsv(items: VaultItem[]): string {
  const header = "name,url,username,password,notes";
  const loginItems = items.filter(
    (item): item is VaultLoginItem => item.type === "LOGIN"
  );

  const rows = loginItems.map((item) => {
    return [
      escapeCsvField(item.title),
      escapeCsvField(item.url),
      escapeCsvField(item.username),
      escapeCsvField(item.password),
      escapeCsvField(item.notes),
    ].join(",");
  });

  return [header, ...rows].join("\n") + "\n";
}

/**
 * Triggers a browser download of a given text content string.
 *
 * @param filename - Target download file name (e.g. backup.json).
 * @param content - Text content to download.
 * @param mimeType - MIME type string (e.g. application/json or text/csv).
 */
export function downloadFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
