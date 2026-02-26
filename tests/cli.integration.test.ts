import { describe, it, expect, beforeAll } from "vitest";
import { spawnSync } from "node:child_process";
import { execaCommand } from "execa";
import { join } from "node:path";

const BIN = join(import.meta.dirname, "..", "dist", "index.js");

/** Run CLI and capture all output */
function run(args: string): { output: string; exitCode: number } {
  const result = spawnSync("node", [BIN, ...args.split(" ").filter(Boolean)], {
    encoding: "utf-8",
    timeout: 10_000,
  });
  const output = (result.stdout ?? "") + (result.stderr ?? "");
  return { output, exitCode: result.status ?? 1 };
}

describe("CLI integration", () => {
  beforeAll(async () => {
    await execaCommand("npx tsup", {
      cwd: join(import.meta.dirname, ".."),
      timeout: 30_000,
    });
  });

  describe("ls", () => {
    it("shows no active sessions", () => {
      const { output } = run("ls");
      expect(output).toContain("waytunnel");
      expect(output).toContain("No active sessions");
    });

    it("exits with code 0", () => {
      const { exitCode } = run("ls");
      expect(exitCode).toBe(0);
    });
  });

  describe("stop", () => {
    it("shows error when no target and no --all", () => {
      const { output, exitCode } = run("stop");
      expect(output).toContain("Specify a session ID or port");
      expect(exitCode).toBe(1);
    });

    it("stop --all with no sessions shows empty message", () => {
      const { output } = run("stop --all");
      expect(output).toContain("No active sessions");
    });

    it("stop non-existent session shows error", () => {
      const { output, exitCode } = run("stop nonexistent");
      expect(output).toContain("No session found");
      expect(exitCode).toBe(1);
    });
  });

  describe("qr", () => {
    it("shows error when no active session", () => {
      const { output, exitCode } = run("qr");
      expect(output).toContain("No active session");
      expect(exitCode).toBe(1);
    });

    it("shows error for non-existent session by port", () => {
      const { output, exitCode } = run("qr 99999");
      expect(output).toContain("No active session");
      expect(exitCode).toBe(1);
    });
  });

  describe("unknown flags", () => {
    it("rejects -ls typo with suggestion", () => {
      const { output, exitCode } = run("-ls");
      expect(output).toContain("Did you mean");
      expect(output).toContain("waytunnel ls");
      expect(exitCode).toBe(1);
    });

    it("rejects --stop typo with suggestion", () => {
      const { output, exitCode } = run("--stop");
      expect(output).toContain("Did you mean");
      expect(output).toContain("waytunnel stop");
      expect(exitCode).toBe(1);
    });

    it("rejects -x", () => {
      const { output, exitCode } = run("-x");
      expect(output).toContain("Unknown option");
      expect(exitCode).toBe(1);
    });

    it("rejects --qr typo with suggestion", () => {
      const { output, exitCode } = run("--qr");
      expect(output).toContain("Did you mean");
      expect(output).toContain("waytunnel qr");
      expect(exitCode).toBe(1);
    });

    it("rejects --install typo with suggestion", () => {
      const { output, exitCode } = run("--install");
      expect(output).toContain("Did you mean");
      expect(output).toContain("waytunnel install");
      expect(exitCode).toBe(1);
    });
  });
});
