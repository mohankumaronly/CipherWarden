/**
 * @file envSerializer.test.ts
 * @description Unit test suite for parseEnvFile and serializeEnv.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseEnvFile, serializeEnv, type EnvEntry } from "../envSerializer.ts";

describe("envSerializer", () => {
  it("T1: Simple KEY=value parses correctly", () => {
    const input = "KEY=value";
    const result = parseEnvFile(input);
    assert.deepEqual(result, [{ key: "KEY", value: "value", isSecret: true }]);
  });

  it("T2: Quoted values KEY=\"hello world\" strip quotes", () => {
    const doubleQuoted = 'GREETING="hello world"';
    assert.deepEqual(parseEnvFile(doubleQuoted), [
      { key: "GREETING", value: "hello world", isSecret: true },
    ]);

    const singleQuoted = "MESSAGE='single quoted text'";
    assert.deepEqual(parseEnvFile(singleQuoted), [
      { key: "MESSAGE", value: "single quoted text", isSecret: true },
    ]);
  });

  it("T3: Comments # comment are skipped", () => {
    const input = "# This is a comment\nKEY=value\n  # Another comment line";
    const result = parseEnvFile(input);
    assert.deepEqual(result, [{ key: "KEY", value: "value", isSecret: true }]);
  });

  it("T4: export KEY=value strips \"export\"", () => {
    const input = "export KEY=value\n  export OTHER=123";
    const result = parseEnvFile(input);
    assert.deepEqual(result, [
      { key: "KEY", value: "value", isSecret: true },
      { key: "OTHER", value: "123", isSecret: true },
    ]);
  });

  it("T5: Empty value KEY= produces { value: \"\" }", () => {
    const input = "EMPTY_KEY=";
    const result = parseEnvFile(input);
    assert.deepEqual(result, [{ key: "EMPTY_KEY", value: "", isSecret: true }]);
  });

  it("T6: Values with = inside (KEY=abc=def) split on first =", () => {
    const input = "CONNECTION_STRING=postgresql://user:pass=word@host:5432/db";
    const result = parseEnvFile(input);
    assert.deepEqual(result, [
      {
        key: "CONNECTION_STRING",
        value: "postgresql://user:pass=word@host:5432/db",
        isSecret: true,
      },
    ]);
  });

  it("T7: isSecret is false for PORT, NODE_ENV, VITE_*", () => {
    const input = [
      "PORT=5000",
      "SERVER_PORT=8080",
      "NODE_ENV=production",
      "VITE_API_URL=https://api.example.com",
      "API_URL=https://backend.example.com",
      "BASE_URL=/api/v1",
      "DATABASE_PASSWORD=supersecret",
    ].join("\n");

    const result = parseEnvFile(input);

    const getSecretStatus = (key: string) =>
      result.find((e) => e.key === key)?.isSecret;

    assert.equal(getSecretStatus("PORT"), false);
    assert.equal(getSecretStatus("SERVER_PORT"), false);
    assert.equal(getSecretStatus("NODE_ENV"), false);
    assert.equal(getSecretStatus("VITE_API_URL"), false);
    assert.equal(getSecretStatus("API_URL"), false);
    assert.equal(getSecretStatus("BASE_URL"), false);
    assert.equal(getSecretStatus("DATABASE_PASSWORD"), true);
  });

  it("T8: serializeEnv produces KEY=value\\n format", () => {
    const entries: EnvEntry[] = [
      { key: "APP_NAME", value: "CipherWarden", isSecret: false },
      { key: "APP_ENV", value: "production", isSecret: false },
    ];
    const output = serializeEnv(entries);
    assert.equal(output, "APP_NAME=CipherWarden\nAPP_ENV=production\n");
  });

  it("T9: serializeEnv quotes values with spaces", () => {
    const entries: EnvEntry[] = [
      { key: "TITLE", value: "Hello World", isSecret: false },
      { key: "MULTI_WORD", value: "several tokens here", isSecret: true },
    ];
    const output = serializeEnv(entries);
    assert.equal(output, 'TITLE="Hello World"\nMULTI_WORD="several tokens here"\n');
  });

  it("T10: Round-trip (parse then serialize) preserves simple keys", () => {
    const original = "FOO=bar\nBAZ=qux\n";
    const parsed = parseEnvFile(original);
    const serialized = serializeEnv(parsed);
    assert.equal(serialized, original);
  });

  it("T11: Malformed lines (just-a-word) are skipped", () => {
    const input = "just-a-word\nVALID_KEY=valid_value\nnot_a_valid_assignment";
    const result = parseEnvFile(input);
    assert.deepEqual(result, [
      { key: "VALID_KEY", value: "valid_value", isSecret: true },
    ]);
  });

  it("T12: Empty input returns []", () => {
    assert.deepEqual(parseEnvFile(""), []);
    assert.deepEqual(parseEnvFile("   \n\n  \t  "), []);
    assert.equal(serializeEnv([]), "");
  });
});
