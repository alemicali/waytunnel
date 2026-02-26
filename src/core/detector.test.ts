import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { detectProject } from "./detector.js";

describe("detectProject", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "waytunnel-test-"));
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it("detects empty directory as unknown", () => {
    const result = detectProject(tmpDir);
    expect(result.type).toBe("unknown");
    expect(result.devCommand).toBe("");
    expect(result.packageManager).toBe("npm");
  });

  it("detects static project with index.html", () => {
    writeFileSync(join(tmpDir, "index.html"), "<html></html>");
    const result = detectProject(tmpDir);
    expect(result.type).toBe("static");
    expect(result.devCommand).toContain("serve");
    expect(result.defaultPort).toBe(3000);
  });

  it("detects Vite project from dependencies", () => {
    writeFileSync(
      join(tmpDir, "package.json"),
      JSON.stringify({ devDependencies: { vite: "^5.0.0" }, scripts: { dev: "vite" } }),
    );
    const result = detectProject(tmpDir);
    expect(result.type).toBe("vite");
    expect(result.defaultPort).toBe(5173);
    expect(result.devCommand).toContain("run dev");
  });

  it("detects Vite project from config file", () => {
    writeFileSync(join(tmpDir, "package.json"), JSON.stringify({ scripts: { dev: "vite" } }));
    writeFileSync(join(tmpDir, "vite.config.ts"), "export default {}");
    const result = detectProject(tmpDir);
    expect(result.type).toBe("vite");
  });

  it("detects Next.js project", () => {
    writeFileSync(
      join(tmpDir, "package.json"),
      JSON.stringify({ dependencies: { next: "^14.0.0" } }),
    );
    const result = detectProject(tmpDir);
    expect(result.type).toBe("next");
    expect(result.defaultPort).toBe(3000);
  });

  it("detects Next.js from config file", () => {
    writeFileSync(join(tmpDir, "package.json"), JSON.stringify({}));
    writeFileSync(join(tmpDir, "next.config.mjs"), "export default {}");
    const result = detectProject(tmpDir);
    expect(result.type).toBe("next");
  });

  it("detects Hono project", () => {
    writeFileSync(
      join(tmpDir, "package.json"),
      JSON.stringify({ dependencies: { hono: "^4.0.0" }, scripts: { dev: "tsx src/index.ts" } }),
    );
    const result = detectProject(tmpDir);
    expect(result.type).toBe("hono");
    expect(result.defaultPort).toBe(3000);
  });

  it("detects Astro project", () => {
    writeFileSync(
      join(tmpDir, "package.json"),
      JSON.stringify({ dependencies: { astro: "^4.0.0" } }),
    );
    const result = detectProject(tmpDir);
    expect(result.type).toBe("astro");
    expect(result.defaultPort).toBe(4321);
  });

  it("detects Remix project", () => {
    writeFileSync(
      join(tmpDir, "package.json"),
      JSON.stringify({ devDependencies: { "@remix-run/dev": "^2.0.0" } }),
    );
    const result = detectProject(tmpDir);
    expect(result.type).toBe("remix");
    expect(result.defaultPort).toBe(5173);
  });

  it("falls back to unknown with dev script", () => {
    writeFileSync(
      join(tmpDir, "package.json"),
      JSON.stringify({ scripts: { dev: "node server.js" } }),
    );
    const result = detectProject(tmpDir);
    expect(result.type).toBe("unknown");
    expect(result.devCommand).toContain("run dev");
  });

  it("falls back to unknown with start script", () => {
    writeFileSync(
      join(tmpDir, "package.json"),
      JSON.stringify({ scripts: { start: "node server.js" } }),
    );
    const result = detectProject(tmpDir);
    expect(result.type).toBe("unknown");
    expect(result.devCommand).toContain("run start");
  });

  // Package manager detection
  it("detects bun from bun.lockb", () => {
    writeFileSync(join(tmpDir, "package.json"), JSON.stringify({ scripts: { dev: "bun dev" } }));
    writeFileSync(join(tmpDir, "bun.lockb"), "");
    const result = detectProject(tmpDir);
    expect(result.packageManager).toBe("bun");
    expect(result.devCommand).toContain("bun");
  });

  it("detects pnpm from pnpm-lock.yaml", () => {
    writeFileSync(join(tmpDir, "package.json"), JSON.stringify({ scripts: { dev: "vite" } }));
    writeFileSync(join(tmpDir, "pnpm-lock.yaml"), "");
    const result = detectProject(tmpDir);
    expect(result.packageManager).toBe("pnpm");
    expect(result.devCommand).toContain("pnpm");
  });

  it("detects yarn from yarn.lock", () => {
    writeFileSync(join(tmpDir, "package.json"), JSON.stringify({ scripts: { dev: "vite" } }));
    writeFileSync(join(tmpDir, "yarn.lock"), "");
    const result = detectProject(tmpDir);
    expect(result.packageManager).toBe("yarn");
    expect(result.devCommand).toContain("yarn");
  });

  it("defaults to npm when no lockfile", () => {
    writeFileSync(join(tmpDir, "package.json"), JSON.stringify({ scripts: { dev: "vite" } }));
    const result = detectProject(tmpDir);
    expect(result.packageManager).toBe("npm");
  });

  it("prioritizes Next.js over Vite when both present", () => {
    writeFileSync(
      join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: { next: "^14.0.0" },
        devDependencies: { vite: "^5.0.0" },
      }),
    );
    const result = detectProject(tmpDir);
    expect(result.type).toBe("next");
  });

  it("uses bunx for static with bun", () => {
    writeFileSync(join(tmpDir, "index.html"), "<html></html>");
    writeFileSync(join(tmpDir, "bun.lockb"), "");
    const result = detectProject(tmpDir);
    expect(result.type).toBe("static");
    expect(result.devCommand).toContain("bunx");
  });
});
