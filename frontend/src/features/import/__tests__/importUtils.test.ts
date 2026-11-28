/**
 * @file importUtils.test.ts
 * @description Unit tests for CipherWarden JSON backup and Chrome CSV import parsers.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseCipherWardenJson, parseChromeCsv } from "../importUtils.ts";

describe("importUtils", () => {
  describe("parseCipherWardenJson", () => {
    it("parses valid JSON backup containing all four vault item types", () => {
      const backup = JSON.stringify({
        version: 1,
        exportedAt: "2026-11-28T12:00:00.000Z",
        vaultId: "vault-abc-123",
        folders: [{ name: "Work" }, { name: "Personal" }],
        items: [
          {
            type: "LOGIN",
            title: "GitHub",
            username: "octocat",
            password: "super-secret-password",
            url: "https://github.com",
            notes: "Developer login",
            folderName: "Work",
          },
          {
            type: "CARD",
            title: "Corporate Visa",
            cardholderName: "John Doe",
            cardNumber: "4111222233334444",
            expiry: "12/28",
            cvv: "123",
            folderName: "Work",
          },
          {
            type: "NOTE",
            title: "Office WiFi",
            content: "SSID: OfficeNet / Pass: 12345",
            folderName: "Personal",
          },
          {
            type: "ENV",
            title: "Production Env",
            environment: "production",
            entries: [{ key: "DATABASE_URL", value: "postgres://...", isSecret: true }],
            folderName: "Work",
          },
        ],
      });

      const parsed = parseCipherWardenJson(backup);
      assert.equal(parsed.vaultId, "vault-abc-123");
      assert.equal(parsed.folders.length, 2);
      assert.deepEqual(parsed.folders, ["Work", "Personal"]);
      assert.equal(parsed.items.length, 4);

      assert.equal(parsed.items[0].type, "LOGIN");
      assert.equal(parsed.items[0].folderName, "Work");
      assert.equal(parsed.items[1].type, "CARD");
      assert.equal(parsed.items[2].type, "NOTE");
      assert.equal(parsed.items[3].type, "ENV");
    });

    it("throws when version is not 1", () => {
      const backup = JSON.stringify({ version: 2, items: [] });
      assert.throws(() => parseCipherWardenJson(backup), /Unsupported backup version/);
    });

    it("throws when items array is missing", () => {
      const backup = JSON.stringify({ version: 1 });
      assert.throws(() => parseCipherWardenJson(backup), /items.*required/);
    });

    it("throws on malformed JSON", () => {
      assert.throws(() => parseCipherWardenJson("{ malformed"), /Not valid JSON/);
    });
  });

  describe("parseChromeCsv", () => {
    it("parses standard Chrome CSV with quotes and commas", () => {
      const csv = [
        "name,url,username,password,notes",
        '"GitHub, Inc.","https://github.com","octocat","secret,password","my ""quoted"" note"',
        "Google,https://google.com,user@gmail.com,p@ss123,",
      ].join("\n");

      const items = parseChromeCsv(csv);
      assert.equal(items.length, 2);

      assert.equal(items[0].type, "LOGIN");
      assert.equal(items[0].title, "GitHub, Inc.");
      assert.equal(items[0].url, "https://github.com");
      assert.equal(items[0].username, "octocat");
      assert.equal(items[0].password, "secret,password");
      assert.equal(items[0].notes, 'my "quoted" note');

      assert.equal(items[1].title, "Google");
      assert.equal(items[1].username, "user@gmail.com");
      assert.equal(items[1].password, "p@ss123");
    });

    it("handles alternative header order and casing", () => {
      const csv = [
        "URL,PASSWORD,USERNAME,TITLE",
        "https://example.com,p@ss,admin,Admin Portal",
      ].join("\n");

      const items = parseChromeCsv(csv);
      assert.equal(items.length, 1);
      assert.equal(items[0].title, "Admin Portal");
      assert.equal(items[0].url, "https://example.com");
      assert.equal(items[0].username, "admin");
      assert.equal(items[0].password, "p@ss");
    });

    it("returns empty array on blank input", () => {
      assert.deepEqual(parseChromeCsv(""), []);
      assert.deepEqual(parseChromeCsv("   \n\n  "), []);
    });
  });
});
