import { describe, it, expect, afterEach } from "vitest";
import { spawn, execSync, type ChildProcess } from "node:child_process";
import { join } from "node:path";
import net from "node:net";

const BIN = join(import.meta.dirname, "..", "dist", "index.js");
const TEST_PROJECT_DIR = process.env.WAYTUNNEL_TEST_PROJECT ?? join(import.meta.dirname, "..", "fixtures", "vite-app");

function isPortOpen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host: "localhost" });
    socket.setTimeout(1000);
    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.on("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.on("error", () => resolve(false));
  });
}

async function waitFor(
  fn: () => Promise<boolean>,
  timeout = 30_000,
  interval = 500,
): Promise<void> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error(`waitFor timed out after ${timeout}ms`);
}

function getPidsOnPort(port: number): number[] {
  try {
    const output = execSync(`lsof -ti :${port} 2>/dev/null || true`, { encoding: "utf-8" });
    return output.trim().split("\n").filter(Boolean).map(Number).filter((n) => !isNaN(n));
  } catch {
    return [];
  }
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function forceCleanPort(port: number): void {
  const pids = getPidsOnPort(port);
  for (const pid of pids) {
    try { process.kill(pid, "SIGKILL"); } catch { /* ignore */ }
  }
}

/** Spawn waytunnel as a direct node process */
function spawnWaytunnel(args: string[], cwd: string): { proc: ChildProcess; getOutput: () => string; killGroup: (signal?: NodeJS.Signals) => void } {
  let output = "";
  const proc = spawn("node", [BIN, ...args], {
    cwd,
    stdio: "pipe",
    detached: true,
  });
  proc.stdout?.on("data", (chunk: Buffer) => { output += chunk.toString(); });
  proc.stderr?.on("data", (chunk: Buffer) => { output += chunk.toString(); });
  return {
    proc,
    getOutput: () => output,
    killGroup(signal: NodeJS.Signals = "SIGTERM") {
      try { process.kill(-proc.pid!, signal); } catch { proc.kill(signal); }
    },
  };
}

// Track for cleanup
let activeProc: ChildProcess | null = null;
let activePort: number | null = null;

afterEach(async () => {
  if (activeProc && !activeProc.killed) {
    activeProc.kill("SIGKILL");
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (activePort) {
    forceCleanPort(activePort);
    await new Promise((r) => setTimeout(r, 500));
  }
  activeProc = null;
  activePort = null;
});

describe("lifecycle: vite project", () => {
  it("starts vite via passthrough and kills cleanly on SIGTERM", async () => {
    const port = 5199;
    activePort = port;
    forceCleanPort(port);

    // Note: "--" is handled by index.ts before citty sees it
    const { proc, getOutput, killGroup } = spawnWaytunnel(
      ["--no-qr", "--", "npx", "vite", "--port", String(port), "--host"],
      TEST_PROJECT_DIR,
    );
    activeProc = proc;

    // Wait for vite to start
    await waitFor(() => isPortOpen(port), 60_000);
    expect(await isPortOpen(port)).toBe(true);

    // Record PIDs on port
    const pidsBefore = getPidsOnPort(port);
    expect(pidsBefore.length).toBeGreaterThan(0);

    // Send SIGTERM to the process group so waytunnel's cleanup runs
    killGroup("SIGTERM");

    // Wait for process to exit
    await new Promise<void>((resolve) => {
      proc.on("exit", () => resolve());
      setTimeout(resolve, 10000);
    });

    // Give OS time to release port and for cleanup to finish
    await new Promise((r) => setTimeout(r, 5000));

    // Port must be free
    expect(await isPortOpen(port)).toBe(false);

    // All server PIDs must be dead
    for (const pid of pidsBefore) {
      expect(isPidAlive(pid)).toBe(false);
    }
  }, 90_000);

  it("auto-detects vite and kills cleanly", async () => {
    const { proc, getOutput, killGroup } = spawnWaytunnel(["--no-qr"], TEST_PROJECT_DIR);
    activeProc = proc;

    // Wait for detection message
    await waitFor(async () => getOutput().includes("Detected"), 15_000);
    expect(getOutput()).toContain("vite");

    // Find which port vite ended up on
    await waitFor(async () => {
      for (const p of [5173, 5174, 5175, 5176, 5177]) {
        if (await isPortOpen(p)) return true;
      }
      return false;
    }, 60_000);

    let vitePort = 0;
    for (const p of [5173, 5174, 5175, 5176, 5177]) {
      if (await isPortOpen(p)) { vitePort = p; break; }
    }
    activePort = vitePort;
    expect(vitePort).toBeGreaterThan(0);

    const pidsBefore = getPidsOnPort(vitePort);

    // Send SIGTERM to the process group so waytunnel's cleanup runs
    killGroup("SIGTERM");
    await new Promise<void>((resolve) => {
      proc.on("exit", () => resolve());
      setTimeout(resolve, 10000);
    });
    await new Promise((r) => setTimeout(r, 5000));

    expect(await isPortOpen(vitePort)).toBe(false);
    for (const pid of pidsBefore) {
      expect(isPidAlive(pid)).toBe(false);
    }
  }, 90_000);

  it("session appears in ls and disappears after kill", async () => {
    const port = 5196;
    activePort = port;
    forceCleanPort(port);

    const { proc, getOutput, killGroup } = spawnWaytunnel(
      ["--no-qr", "--", "npx", "vite", "--port", String(port), "--host"],
      TEST_PROJECT_DIR,
    );
    activeProc = proc;

    // Wait for tunnel and session registration
    await waitFor(() => isPortOpen(port), 60_000);
    await waitFor(async () => getOutput().includes("Tunnel ready"), 60_000);

    // Session must be in ls
    const lsBefore = execSync(`node ${BIN} ls 2>&1`, { encoding: "utf-8" });
    expect(lsBefore).toContain(String(port));

    // Send SIGTERM to the process group so waytunnel's cleanup runs
    killGroup("SIGTERM");
    await new Promise<void>((resolve) => {
      proc.on("exit", () => resolve());
      setTimeout(resolve, 10000);
    });
    await new Promise((r) => setTimeout(r, 5000));

    // Session must be gone
    const lsAfter = execSync(`node ${BIN} ls 2>&1`, { encoding: "utf-8" });
    expect(lsAfter).toContain("No active sessions");
  }, 120_000);
});
