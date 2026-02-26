import { describe, it, expect } from "vitest";
import {
  renderBanner,
  renderStatus,
  renderQRCode,
  renderKeyboardShortcuts,
  renderSessionTable,
} from "./display.js";
import type { Session } from "../core/session.js";

describe("renderBanner", () => {
  it("includes waytunnel name", () => {
    const banner = renderBanner();
    expect(banner).toContain("waytunnel");
  });

  it("includes tagline", () => {
    const banner = renderBanner();
    expect(banner).toContain("dev on the go");
  });
});

describe("renderStatus", () => {
  it("shows local URL with port", () => {
    const status = renderStatus({
      port: 3000,
      provider: "cloudflare",
    });
    expect(status).toContain("localhost:3000");
  });

  it("shows tunnel URL when provided", () => {
    const status = renderStatus({
      port: 3000,
      tunnelUrl: "https://test.trycloudflare.com",
      provider: "cloudflare",
    });
    expect(status).toContain("test.trycloudflare.com");
  });

  it("shows connecting when no tunnel URL", () => {
    const status = renderStatus({
      port: 3000,
      provider: "cloudflare",
    });
    expect(status).toContain("connecting...");
  });

  it("shows command when provided", () => {
    const status = renderStatus({
      port: 3000,
      provider: "cloudflare",
      command: "bun dev",
    });
    expect(status).toContain("bun dev");
  });

  it("shows project type when not unknown", () => {
    const status = renderStatus({
      port: 5173,
      provider: "cloudflare",
      projectType: "vite",
    });
    expect(status).toContain("vite");
  });

  it("hides project type when unknown", () => {
    const status = renderStatus({
      port: 3000,
      provider: "cloudflare",
      projectType: "unknown",
    });
    expect(status).not.toContain("Project");
  });

  it("shows provider name", () => {
    const status = renderStatus({
      port: 3000,
      tunnelUrl: "https://test.trycloudflare.com",
      provider: "cloudflare",
    });
    expect(status).toContain("cloudflare");
  });

  it("shows tag when provided", () => {
    const status = renderStatus({
      port: 3000,
      provider: "cloudflare",
      tag: "api",
    });
    expect(status).toContain("api");
  });

  it("hides tag when not provided", () => {
    const status = renderStatus({
      port: 3000,
      provider: "cloudflare",
    });
    expect(status).not.toContain("Tag");
  });
});

describe("renderQRCode", () => {
  it("generates a non-empty QR code string", async () => {
    const qr = await renderQRCode("https://example.com");
    expect(qr).toBeTruthy();
    expect(qr.length).toBeGreaterThan(50);
  });

  it("contains block characters", async () => {
    const qr = await renderQRCode("https://example.com");
    // QR code in terminal uses unicode block chars
    expect(qr).toMatch(/[▀▄█ ]/);
  });
});

describe("renderKeyboardShortcuts", () => {
  it("shows all shortcuts", () => {
    const shortcuts = renderKeyboardShortcuts();
    expect(shortcuts).toContain("q");
    expect(shortcuts).toContain("quit");
    expect(shortcuts).toContain("r");
    expect(shortcuts).toContain("restart");
    expect(shortcuts).toContain("c");
    expect(shortcuts).toContain("copy");
    expect(shortcuts).toContain("o");
    expect(shortcuts).toContain("browser");
  });
});

describe("renderSessionTable", () => {
  it("shows empty message for no sessions", () => {
    const table = renderSessionTable([]);
    expect(table).toContain("No active sessions");
  });

  it("renders session rows", () => {
    const sessions: Session[] = [
      {
        id: "abc12345",
        pid: 1234,
        port: 5173,
        tunnelUrl: "https://test.trycloudflare.com",
        command: "bun dev",
        cwd: "/home/test",
        provider: "cloudflare",
        startedAt: "2026-02-21T10:00:00Z",
      },
    ];
    const table = renderSessionTable(sessions);
    expect(table).toContain("abc12345");
    expect(table).toContain("5173");
    expect(table).toContain("cloudflare");
    expect(table).toContain("bun dev");
  });

  it("renders multiple sessions", () => {
    const sessions: Session[] = [
      {
        id: "session1",
        pid: 1234,
        port: 3000,
        cwd: "/tmp",
        provider: "cloudflare",
        startedAt: "2026-02-21T10:00:00Z",
      },
      {
        id: "session2",
        pid: 5678,
        port: 3001,
        tunnelUrl: "https://abc.trycloudflare.com",
        cwd: "/tmp",
        provider: "lt",
        startedAt: "2026-02-21T10:01:00Z",
      },
    ];
    const table = renderSessionTable(sessions);
    expect(table).toContain("session1");
    expect(table).toContain("session2");
    expect(table).toContain("3000");
    expect(table).toContain("3001");
  });

  it("shows connecting for session without tunnel URL", () => {
    const sessions: Session[] = [
      {
        id: "test1234",
        pid: 1234,
        port: 3000,
        cwd: "/tmp",
        provider: "cloudflare",
        startedAt: "2026-02-21T10:00:00Z",
      },
    ];
    const table = renderSessionTable(sessions);
    expect(table).toContain("connecting...");
  });

  it("shows header row", () => {
    const sessions: Session[] = [
      {
        id: "test1234",
        pid: 1234,
        port: 3000,
        cwd: "/tmp",
        provider: "cloudflare",
        startedAt: "2026-02-21T10:00:00Z",
      },
    ];
    const table = renderSessionTable(sessions);
    expect(table).toContain("ID");
    expect(table).toContain("Port");
    expect(table).toContain("Provider");
  });

  it("shows Tag column when sessions have tags", () => {
    const sessions: Session[] = [
      {
        id: "abc12345",
        pid: 1234,
        port: 3000,
        tag: "api",
        cwd: "/tmp",
        provider: "cloudflare",
        startedAt: "2026-02-21T10:00:00Z",
      },
    ];
    const table = renderSessionTable(sessions);
    expect(table).toContain("Tag");
    expect(table).toContain("api");
  });

  it("hides Tag column when no sessions have tags", () => {
    const sessions: Session[] = [
      {
        id: "abc12345",
        pid: 1234,
        port: 3000,
        cwd: "/tmp",
        provider: "cloudflare",
        startedAt: "2026-02-21T10:00:00Z",
      },
    ];
    const table = renderSessionTable(sessions);
    expect(table).not.toContain("Tag");
  });
});
