/**
 * @file exportUtils.test.ts
 * @description Unit tests for JSON and CSV vault export functions.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { exportAsJson, exportAsCsv } from "../exportUtils.ts";
import type { VaultFolder, VaultItem } from "../../../types/index.ts";

describe("exportUtils", () => {
  const folders: VaultFolder[] = [
    { id: "f-1", name: "Work", createdAt: "2026-01-01T00:00:00Z" },
    { id: "f-2", name: "Personal", createdAt: "2026-01-01T00:00:00Z" },
  ];

  const items: VaultItem[] = [
    {
      id: "item-1",
      type: "LOGIN",
      isFavorite: true,
      folderId: "f-1",
      title: "GitHub, Inc.",
      username: 'user"name',
      password: "secret,password\nwith newline",
      url: "https://github.com",
      notes: 'Some "quoted" notes',
      recordVersion: 1,
      encryptionVersion: 1,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    {
      id: "item-2",
      type: "CARD",
      isFavorite: false,
      folderId: "f-2",
      title: "Credit Card",
      cardholderName: "John Doe",
      cardNumber: "4111222233334444",
      expiry: "12/28",
      cvv: "123",
      recordVersion: 1,
      encryptionVersion: 1,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    {
      id: "item-3",
      type: "NOTE",
      isFavorite: false,
      folderId: null,
      title: "Secret Note",
      content: "Confidential plain text",
      recordVersion: 1,
      encryptionVersion: 1,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    {
      id: "item-4",
      type: "ENV",
      isFavorite: false,
      folderId: "f-1",
      title: "App Env",
      environment: "production",
      entries: [{ key: "API_KEY", value: "secret123", isSecret: true }],
      recordVersion: 1,
      encryptionVersion: 1,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
  ];

  it("exports vault as JSON with resolved folderName", () => {
    const raw = exportAsJson(items, folders, "vault-123");
    const parsed = JSON.parse(raw);

    assert.equal(parsed.version, 1);
    assert.equal(parsed.vaultId, "vault-123");
    assert.equal(parsed.folders.length, 2);
    assert.equal(parsed.folders[0].name, "Work");
    assert.equal(parsed.items.length, 4);

    // Verify folderName resolution
    assert.equal(parsed.items[0].folderName, "Work");
    assert.equal(parsed.items[1].folderName, "Personal");
    assert.equal(parsed.items[2].folderName, null);
    assert.equal(parsed.items[3].folderName, "Work");

    // Verify all item types exist
    assert.equal(parsed.items[0].type, "LOGIN");
    assert.equal(parsed.items[1].type, "CARD");
    assert.equal(parsed.items[2].type, "NOTE");
    assert.equal(parsed.items[3].type, "ENV");
  });

  it("exports LOGIN items as CSV with proper RFC 4180 escaping", () => {
    const csv = exportAsCsv(items);
    assert.ok(csv.startsWith("name,url,username,password,notes\n"));

    // Verify CSV escaping for comma in title, quote in username, comma/newline in password
    assert.ok(csv.includes('"GitHub, Inc."'));
    assert.ok(csv.includes('"user""name"'));
    assert.ok(csv.includes('"secret,password\nwith newline"'));
    assert.ok(csv.includes('"Some ""quoted"" notes"'));
  });

  it("handles commas in URLs properly", () => {
    const commaItem: VaultItem = {
      id: "item-5",
      type: "LOGIN",
      isFavorite: false,
      folderId: null,
      title: "Comma Test",
      username: "user",
      password: "password",
      url: "https://example.com/path,with,comma",
      recordVersion: 1,
      encryptionVersion: 1,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    };

    const csv = exportAsCsv([commaItem]);
    assert.ok(csv.includes('"https://example.com/path,with,comma"'));
  });
});
