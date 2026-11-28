/**
 * @file importUtils.ts
 * @description Parsers for restoring CipherWarden JSON backups and importing standard Chrome/Edge CSV credential exports.
 */

import type { PlainVaultPayload } from "../../crypto/vaultKey";

export interface ParsedJsonBackup {
  items: Array<PlainVaultPayload & { folderName?: string }>;
  folders: string[];
  exportedAt: string;
  vaultId?: string;
}

/**
 * Tokenizes a raw CSV string into a 2D array of cells according to RFC 4180.
 * Accurately handles quoted fields, escaped quotes (""), embedded commas, and multiline values.
 *
 * @param raw - Raw CSV file string.
 * @returns Array of row arrays containing cell values.
 */
function parseCsvRows(raw: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let insideQuotes = false;
  let i = 0;

  while (i < raw.length) {
    const char = raw[i];

    if (insideQuotes) {
      if (char === '"') {
        if (i + 1 < raw.length && raw[i + 1] === '"') {
          // Doubled quote inside quoted string: "" -> "
          currentField += '"';
          i += 2;
          continue;
        } else {
          // Closing quote
          insideQuotes = false;
          i++;
          continue;
        }
      } else {
        currentField += char;
        i++;
        continue;
      }
    } else {
      if (char === '"') {
        insideQuotes = true;
        i++;
        continue;
      } else if (char === ",") {
        currentRow.push(currentField);
        currentField = "";
        i++;
        continue;
      } else if (char === "\r") {
        if (i + 1 < raw.length && raw[i + 1] === "\n") {
          i++;
        }
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
        i++;
        continue;
      } else if (char === "\n") {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
        i++;
        continue;
      } else {
        currentField += char;
        i++;
        continue;
      }
    }
  }

  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Parses and validates a CipherWarden JSON backup file.
 *
 * @param raw - Raw JSON backup string.
 * @returns Parsed items with resolved folder names, folder list, and metadata.
 * @throws Error if the JSON is malformed, version is unsupported, or required fields are missing.
 */
export function parseCipherWardenJson(raw: string): ParsedJsonBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Invalid backup file: Not valid JSON.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid backup format: Expected root object.");
  }

  const data = parsed as Record<string, unknown>;

  if (data.version !== 1) {
    throw new Error(
      `Unsupported backup version: ${String(data.version)}. Expected version 1.`
    );
  }

  if (!Array.isArray(data.items)) {
    throw new Error("Invalid backup format: 'items' array is required.");
  }

  const folderNames: string[] = [];
  if (Array.isArray(data.folders)) {
    data.folders.forEach((f) => {
      if (typeof f === "string" && f.trim()) {
        folderNames.push(f.trim());
      } else if (f && typeof f === "object" && "name" in f) {
        const name = String((f as { name: unknown }).name).trim();
        if (name) folderNames.push(name);
      }
    });
  }

  const items: Array<PlainVaultPayload & { folderName?: string }> = [];

  for (const rawItem of data.items) {
    if (!rawItem || typeof rawItem !== "object") continue;
    const itemObj = rawItem as Record<string, unknown>;
    const type = String(itemObj.type || "LOGIN");
    const folderName =
      typeof itemObj.folderName === "string" && itemObj.folderName.trim()
        ? itemObj.folderName.trim()
        : undefined;

    switch (type) {
      case "CARD":
        items.push({
          type: "CARD",
          title: String(itemObj.title || "Untitled Card"),
          cardholderName: String(itemObj.cardholderName || ""),
          cardNumber: String(itemObj.cardNumber || ""),
          expiry: String(itemObj.expiry || ""),
          cvv: String(itemObj.cvv || ""),
          notes: itemObj.notes ? String(itemObj.notes) : undefined,
          folderName,
        });
        break;

      case "NOTE":
        items.push({
          type: "NOTE",
          title: String(itemObj.title || "Untitled Note"),
          content: String(itemObj.content || ""),
          notes: itemObj.notes ? String(itemObj.notes) : undefined,
          folderName,
        });
        break;

      case "ENV":
        items.push({
          type: "ENV",
          title: String(itemObj.title || "Untitled Env"),
          environment: String(itemObj.environment || ""),
          entries: Array.isArray(itemObj.entries)
            ? itemObj.entries.map((e) => {
                const entry = (e && typeof e === "object" ? e : {}) as Record<
                  string,
                  unknown
                >;
                return {
                  key: String(entry.key || ""),
                  value: String(entry.value || ""),
                  isSecret: Boolean(entry.isSecret),
                };
              })
            : [],
          notes: itemObj.notes ? String(itemObj.notes) : undefined,
          folderName,
        });
        break;

      case "LOGIN":
      default:
        items.push({
          type: "LOGIN",
          title: String(itemObj.title || "Untitled Login"),
          username: String(itemObj.username || ""),
          password: String(itemObj.password || ""),
          url: itemObj.url ? String(itemObj.url) : undefined,
          notes: itemObj.notes ? String(itemObj.notes) : undefined,
          folderName,
        });
        break;
    }
  }

  return {
    items,
    folders: folderNames,
    exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : "",
    vaultId: typeof data.vaultId === "string" ? data.vaultId : undefined,
  };
}

/**
 * Parses standard Chrome or Edge CSV exports into Login vault payloads.
 * Expected headers include: name,url,username,password,notes (order may vary).
 *
 * @param raw - Raw CSV file string.
 * @returns Array of parsed LOGIN PlainVaultPayload records.
 */
export function parseChromeCsv(
  raw: string
): Array<Extract<PlainVaultPayload, { type: "LOGIN" }>> {
  if (!raw || !raw.trim()) {
    return [];
  }

  const rows = parseCsvRows(raw);
  if (rows.length === 0) {
    return [];
  }

  const headerRow = rows[0];
  const headerMap = new Map<string, number>();

  headerRow.forEach((col, idx) => {
    const clean = col.trim().toLowerCase();
    headerMap.set(clean, idx);
  });

  const getColIdx = (...keys: string[]): number => {
    for (const key of keys) {
      const idx = headerMap.get(key);
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const nameIdx = getColIdx("name", "title");
  const urlIdx = getColIdx("url", "website");
  const usernameIdx = getColIdx("username", "user", "login");
  const passwordIdx = getColIdx("password", "pass");
  const notesIdx = getColIdx("notes", "note", "comment");

  const results: Array<Extract<PlainVaultPayload, { type: "LOGIN" }>> = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    // Skip empty lines or malformed rows with no content
    if (!row || row.length === 0 || (row.length === 1 && !row[0].trim())) {
      continue;
    }

    const name = nameIdx !== -1 && row[nameIdx] ? row[nameIdx].trim() : "";
    const url = urlIdx !== -1 && row[urlIdx] ? row[urlIdx].trim() : "";
    const username =
      usernameIdx !== -1 && row[usernameIdx] ? row[usernameIdx].trim() : "";
    const password = passwordIdx !== -1 && row[passwordIdx] ? row[passwordIdx] : "";
    const notes = notesIdx !== -1 && row[notesIdx] ? row[notesIdx].trim() : "";

    const title = name || url || username || `Imported Login ${r}`;

    results.push({
      type: "LOGIN",
      title,
      username,
      password,
      url: url || undefined,
      notes: notes || undefined,
      folderId: null,
    });
  }

  return results;
}
