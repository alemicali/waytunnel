import { createWriteStream, chmodSync, mkdirSync, existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { execFileSync } from "node:child_process";

const BASE_URL = "https://github.com/cloudflare/cloudflared/releases/latest/download";

function getBinaryName(): string {
  const platform = process.platform;
  const arch = process.arch;

  if (platform === "linux") {
    const archMap: Record<string, string> = {
      x64: "cloudflared-linux-amd64",
      arm64: "cloudflared-linux-arm64",
      arm: "cloudflared-linux-arm",
    };
    return archMap[arch] ?? "cloudflared-linux-amd64";
  }

  if (platform === "darwin") {
    return arch === "arm64" ? "cloudflared-darwin-arm64.tgz" : "cloudflared-darwin-amd64.tgz";
  }

  if (platform === "win32") {
    return arch === "x64" ? "cloudflared-windows-amd64.exe" : "cloudflared-windows-386.exe";
  }

  throw new Error(`Unsupported platform: ${platform}/${arch}`);
}

export async function installCloudflared(destDir: string): Promise<boolean> {
  const binaryName = getBinaryName();
  const downloadUrl = `${BASE_URL}/${binaryName}`;
  const isTgz = binaryName.endsWith(".tgz");
  const isWindows = process.platform === "win32";
  const finalName = isWindows ? "cloudflared.exe" : "cloudflared";
  const finalPath = join(destDir, finalName);

  mkdirSync(destDir, { recursive: true, mode: 0o700 });

  try {
    const response = await fetch(downloadUrl, { redirect: "follow" });
    if (!response.ok || !response.body) {
      throw new Error(`Download failed: HTTP ${response.status}`);
    }

    if (isTgz) {
      const tgzPath = join(destDir, binaryName);
      const nodeStream = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
      await pipeline(nodeStream, createWriteStream(tgzPath));
      execFileSync("tar", ["-xzf", tgzPath, "-C", destDir]);
      unlinkSync(tgzPath);
    } else {
      const nodeStream = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
      await pipeline(nodeStream, createWriteStream(finalPath));
    }

    if (!isWindows) {
      chmodSync(finalPath, 0o755);
    }

    return true;
  } catch (error) {
    if (existsSync(finalPath)) unlinkSync(finalPath);
    throw error;
  }
}
