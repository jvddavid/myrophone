import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

function loadLocalEnv(): void {
  const path = resolve(process.cwd(), '.env');

  if (!existsSync(path)) {
    return;
  }

  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separator = trimmed.indexOf('=');

    if (separator < 1) {
      continue;
    }

    const key = trimmed.slice(0, separator).trim();

    if (process.env[key] !== undefined) {
      continue;
    }

    let value = trimmed.slice(separator + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
}

loadLocalEnv();

export default defineConfig({
  test: {
    // Auth flow tests share one database and clean up every "@auth-test.local"
    // user and "Auth Test" tenant, so test files must not run concurrently.
    fileParallelism: false,
    env: process.env.DATABASE_URL
      ? { DATABASE_URL: process.env.DATABASE_URL }
      : undefined,
  },
});
