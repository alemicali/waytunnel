import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { withSessionLock } from "../utils/lock.js";

export interface Session {
  id: string;
  pid: number;
  serverPid?: number;
  tunnelPid?: number;
  port: number;
  tunnelUrl?: string;
  command?: string;
  tag?: string;
  cwd: string;
  provider: string;
  startedAt: string;
}

interface SessionStore {
  sessions: Session[];
}

function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readSessions(filePath: string): Session[] {
  const raw = readFileSync(filePath, "utf-8");
  const store: SessionStore = JSON.parse(raw);
  return store.sessions;
}

function writeSessions(filePath: string, sessions: Session[]): void {
  writeFileSync(filePath, JSON.stringify({ sessions }, null, 2), "utf-8");
}

function pruneDeadSessions(sessions: Session[]): Session[] {
  return sessions.filter((s) => isProcessRunning(s.pid));
}

export async function addSession(session: Omit<Session, "id">): Promise<Session> {
  return withSessionLock(async (filePath) => {
    const sessions = pruneDeadSessions(readSessions(filePath));
    const newSession: Session = { ...session, id: randomUUID().slice(0, 8) };
    sessions.push(newSession);
    writeSessions(filePath, sessions);
    return newSession;
  });
}

export async function removeSession(id: string): Promise<void> {
  return withSessionLock(async (filePath) => {
    const sessions = readSessions(filePath);
    writeSessions(
      filePath,
      sessions.filter((s) => s.id !== id),
    );
  });
}

export async function updateSession(id: string, update: Partial<Session>): Promise<void> {
  return withSessionLock(async (filePath) => {
    const sessions = readSessions(filePath);
    const idx = sessions.findIndex((s) => s.id === id);
    if (idx !== -1) {
      sessions[idx] = { ...sessions[idx]!, ...update };
    }
    writeSessions(filePath, sessions);
  });
}

export async function listSessions(): Promise<Session[]> {
  return withSessionLock(async (filePath) => {
    const sessions = pruneDeadSessions(readSessions(filePath));
    writeSessions(filePath, sessions);
    return sessions;
  });
}

export async function findSession(query: string): Promise<Session | undefined> {
  const sessions = await listSessions();
  return sessions.find((s) => s.id === query || s.port.toString() === query || s.tag === query);
}
