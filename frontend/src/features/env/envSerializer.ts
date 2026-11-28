/**
 * @file envSerializer.ts
 * @description Parser and serializer for .env files used in CipherWarden structured environment variable storage.
 */

export interface EnvEntry {
  key: string;
  value: string;
  isSecret: boolean;
}

/** Non-secret key regex patterns unlikely to contain sensitive credentials. */
const NON_SECRET_PATTERNS: RegExp[] = [
  /^[A-Z_]*PORT$/,
  /^NODE_ENV$/,
  /^VITE_/,
  /^API_URL$/,
  /^BASE_URL$/,
];

/**
 * Determines whether an environment variable key is likely non-sensitive.
 *
 * @param key - The environment variable name.
 * @returns false if the key matches known non-secret patterns, otherwise true.
 */
function determineIsSecret(key: string): boolean {
  return !NON_SECRET_PATTERNS.some((pattern) => pattern.test(key));
}

/**
 * Parses a raw .env file string into structured entries.
 *
 * Rules:
 *   - Skip empty lines and lines starting with #.
 *   - Skip/strip leading "export " declaration on export statements.
 *   - Split on the FIRST "=" only.
 *   - Strip surrounding quotes (matching single or double).
 *   - If no "=" is found, skip the line.
 *   - Default isSecret to true unless the key matches known non-secret patterns.
 *   - Trim whitespace around the key.
 *
 * @param raw - Raw string content of a .env file.
 * @returns Array of parsed structured EnvEntry items.
 */
export function parseEnvFile(raw: string): EnvEntry[] {
  if (!raw || !raw.trim()) {
    return [];
  }

  const lines = raw.split(/\r?\n/);
  const entries: EnvEntry[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    // Skip empty lines and comment lines
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    // Strip optional "export " prefix (common in shell env scripts)
    const lineWithoutExport = trimmed.replace(/^export\s+/, "");

    // Split on the first '=' delimiter only
    const eqIndex = lineWithoutExport.indexOf("=");
    if (eqIndex === -1) {
      // Malformed line with no '=' operator is skipped
      continue;
    }

    const key = lineWithoutExport.slice(0, eqIndex).trim();
    if (!key) {
      // Empty key is invalid
      continue;
    }

    let value = lineWithoutExport.slice(eqIndex + 1).trim();

    // Strip matching surrounding single or double quotes
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }

    entries.push({
      key,
      value,
      isSecret: determineIsSecret(key),
    });
  }

  return entries;
}

/**
 * Serializes structured entries back into standard .env format.
 *
 * Rules:
 *   - Preserves entry order.
 *   - If a value contains spaces or special characters, wrap in double quotes.
 *   - Secret values ARE included (intended for vault export/download).
 *   - Ends with a trailing newline if entries exist.
 *
 * @param entries - Array of EnvEntry records.
 * @returns Formatted .env file string.
 */
export function serializeEnv(entries: EnvEntry[]): string {
  if (!entries || entries.length === 0) {
    return "";
  }

  const lines = entries.map(({ key, value }) => {
    // Wrap in double quotes if value contains spaces or special characters
    const needsQuotes = /[\s"'#=\\]/.test(value);
    const formattedValue = needsQuotes
      ? `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
      : value;

    return `${key}=${formattedValue}`;
  });

  return `${lines.join("\n")}\n`;
}
