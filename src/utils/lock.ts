import * as lockfile from "proper-lockfile";
import { existsSync, mkdirSync, writeFileSync, lstatSync, chmodSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";

let sessionsFilePath = join(homedir(), ".waytunnel", "sessions.json");

export function getSessionsFilePath(): string {
  return sessionsFilePath;
}

/** Override the sessions file path (used in tests) */
export function setSessionsFilePath(path: string): void {
  sessionsFilePath = path;
}

function ensureSessionsDir(): void {
  const dir = dirname(sessionsFilePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
}

function ensureSessionsFile(): void {
  ensureSessionsDir();
  if (existsSync(sessionsFilePath)) {
    // Verify it's a regular file, not a symlink
    const stat = lstatSync(sessionsFilePath);
    if (stat.isSymbolicLink()) {
      throw new Error(`Session file is a symlink — refusing to use: ${sessionsFilePath}`);
    }
  } else {
    writeFileSync(sessionsFilePath, JSON.stringify({ sessions: [] }), { encoding: "utf-8", mode: 0o600 });
  }
}

export async function withSessionLock<T>(fn: (filePath: string) => Promise<T>): Promise<T> {
  ensureSessionsFile();
  const release = await lockfile.lock(sessionsFilePath, {
    retries: {
      retries: 5,
      minTimeout: 100,
      maxTimeout: 1000,
    },
    stale: 10_000,
  });
  try {
    return await fn(sessionsFilePath);
  } finally {
    await release();
  }
}
