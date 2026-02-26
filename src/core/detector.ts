import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type ProjectType = "vite" | "next" | "hono" | "remix" | "astro" | "static" | "unknown";

export interface DetectedProject {
  type: ProjectType;
  devCommand: string;
  defaultPort: number;
  packageManager: "npm" | "yarn" | "pnpm" | "bun";
}

interface PackageJson {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

function detectPackageManager(cwd: string): "npm" | "yarn" | "pnpm" | "bun" {
  if (existsSync(join(cwd, "bun.lockb")) || existsSync(join(cwd, "bun.lock"))) return "bun";
  if (existsSync(join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  if (existsSync(join(cwd, "yarn.lock"))) return "yarn";
  return "npm";
}

function hasDep(pkg: PackageJson, name: string): boolean {
  return !!(pkg.dependencies?.[name] || pkg.devDependencies?.[name]);
}

function hasConfigFile(cwd: string, names: string[]): boolean {
  return names.some((name) => existsSync(join(cwd, name)));
}

export function detectProject(cwd: string): DetectedProject {
  const pm = detectPackageManager(cwd);
  const pkgPath = join(cwd, "package.json");

  if (!existsSync(pkgPath)) {
    if (existsSync(join(cwd, "index.html"))) {
      return { type: "static", devCommand: `${pm === "bun" ? "bunx" : "npx"} serve .`, defaultPort: 3000, packageManager: pm };
    }
    return { type: "unknown", devCommand: "", defaultPort: 3000, packageManager: pm };
  }

  const pkg: PackageJson = JSON.parse(readFileSync(pkgPath, "utf-8"));

  if (hasDep(pkg, "next") || hasConfigFile(cwd, ["next.config.js", "next.config.ts", "next.config.mjs"])) {
    return { type: "next", devCommand: `${pm} run dev`, defaultPort: 3000, packageManager: pm };
  }

  if (hasDep(pkg, "@remix-run/dev") || hasConfigFile(cwd, ["remix.config.js", "remix.config.ts"])) {
    return { type: "remix", devCommand: `${pm} run dev`, defaultPort: 5173, packageManager: pm };
  }

  if (hasDep(pkg, "astro") || hasConfigFile(cwd, ["astro.config.mjs", "astro.config.ts"])) {
    return { type: "astro", devCommand: `${pm} run dev`, defaultPort: 4321, packageManager: pm };
  }

  if (hasDep(pkg, "vite") || hasConfigFile(cwd, ["vite.config.ts", "vite.config.js", "vite.config.mjs"])) {
    return { type: "vite", devCommand: `${pm} run dev`, defaultPort: 5173, packageManager: pm };
  }

  if (hasDep(pkg, "hono")) {
    return { type: "hono", devCommand: `${pm} run dev`, defaultPort: 3000, packageManager: pm };
  }

  if (pkg.scripts?.dev) {
    return { type: "unknown", devCommand: `${pm} run dev`, defaultPort: 3000, packageManager: pm };
  }

  if (pkg.scripts?.start) {
    return { type: "unknown", devCommand: `${pm} run start`, defaultPort: 3000, packageManager: pm };
  }

  return { type: "unknown", devCommand: "", defaultPort: 3000, packageManager: pm };
}
