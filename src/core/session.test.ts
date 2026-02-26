import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setSessionsFilePath } from "../utils/lock.js";
import { addSession, removeSession, updateSession, listSessions, findSession, type Session } from "./session.js";

function makeSession(overrides: Partial<Omit<Session, "id">> = {}): Omit<Session, "id"> {
  return {
    pid: process.pid, // use our own PID so it's "alive"
    port: 3000,
    cwd: "/tmp",
    provider: "cloudflare",
    startedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("session manager", () => {
  let tmpDir: string;
  let sessionsFile: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "waytunnel-session-test-"));
    sessionsFile = join(tmpDir, "sessions.json");
    setSessionsFilePath(sessionsFile);
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it("starts with empty session list", async () => {
    const sessions = await listSessions();
    expect(sessions).toEqual([]);
  });

  it("adds a session", async () => {
    const session = await addSession(makeSession({ port: 5173 }));
    expect(session.id).toBeDefined();
    expect(session.id.length).toBe(8);
    expect(session.port).toBe(5173);

    const sessions = await listSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.port).toBe(5173);
  });

  it("adds multiple sessions", async () => {
    await addSession(makeSession({ port: 3000 }));
    await addSession(makeSession({ port: 3001 }));
    await addSession(makeSession({ port: 3002 }));

    const sessions = await listSessions();
    expect(sessions).toHaveLength(3);
  });

  it("removes a session by id", async () => {
    const s1 = await addSession(makeSession({ port: 3000 }));
    const s2 = await addSession(makeSession({ port: 3001 }));

    await removeSession(s1.id);
    const sessions = await listSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.id).toBe(s2.id);
  });

  it("removing non-existent id does nothing", async () => {
    await addSession(makeSession({ port: 3000 }));
    await removeSession("nonexistent");
    const sessions = await listSessions();
    expect(sessions).toHaveLength(1);
  });

  it("updates a session", async () => {
    const session = await addSession(makeSession({ port: 3000 }));
    await updateSession(session.id, { tunnelUrl: "https://test.trycloudflare.com" });

    const sessions = await listSessions();
    expect(sessions[0]!.tunnelUrl).toBe("https://test.trycloudflare.com");
  });

  it("finds session by id", async () => {
    const session = await addSession(makeSession({ port: 4000 }));
    const found = await findSession(session.id);
    expect(found).toBeDefined();
    expect(found!.port).toBe(4000);
  });

  it("finds session by port", async () => {
    await addSession(makeSession({ port: 4001 }));
    const found = await findSession("4001");
    expect(found).toBeDefined();
    expect(found!.port).toBe(4001);
  });

  it("returns undefined for non-existent session", async () => {
    const found = await findSession("nonexistent");
    expect(found).toBeUndefined();
  });

  it("prunes sessions with dead PIDs", async () => {
    // Add a session with a PID that definitely doesn't exist
    const session = await addSession(makeSession({ pid: 999999, port: 5000 }));
    expect(session.id).toBeDefined();

    // Listing should prune it
    const sessions = await listSessions();
    expect(sessions).toHaveLength(0);
  });

  it("keeps sessions with alive PIDs", async () => {
    // Use our own PID (always alive)
    await addSession(makeSession({ pid: process.pid, port: 5001 }));
    const sessions = await listSessions();
    expect(sessions).toHaveLength(1);
  });

  it("writes valid JSON to file", async () => {
    await addSession(makeSession({ port: 6000 }));
    const raw = readFileSync(sessionsFile, "utf-8");
    const parsed = JSON.parse(raw);
    expect(parsed).toHaveProperty("sessions");
    expect(Array.isArray(parsed.sessions)).toBe(true);
    expect(parsed.sessions).toHaveLength(1);
  });

  it("generates unique session IDs", async () => {
    const s1 = await addSession(makeSession({ port: 7000 }));
    const s2 = await addSession(makeSession({ port: 7001 }));
    const s3 = await addSession(makeSession({ port: 7002 }));
    const ids = new Set([s1.id, s2.id, s3.id]);
    expect(ids.size).toBe(3);
  });

  it("stores optional fields correctly", async () => {
    const session = await addSession(
      makeSession({
        port: 8000,
        command: "bun dev",
        tunnelUrl: "https://abc.trycloudflare.com",
        serverPid: 12345,
        tunnelPid: 12346,
      }),
    );

    const found = await findSession(session.id);
    expect(found!.command).toBe("bun dev");
    expect(found!.tunnelUrl).toBe("https://abc.trycloudflare.com");
    expect(found!.serverPid).toBe(12345);
    expect(found!.tunnelPid).toBe(12346);
  });

  it("stores and retrieves tag", async () => {
    const session = await addSession(makeSession({ port: 9000, tag: "api" }));
    const found = await findSession(session.id);
    expect(found!.tag).toBe("api");
  });

  it("finds session by tag", async () => {
    await addSession(makeSession({ port: 9001, tag: "frontend" }));
    await addSession(makeSession({ port: 9002, tag: "backend" }));
    const found = await findSession("backend");
    expect(found).toBeDefined();
    expect(found!.port).toBe(9002);
  });
});
