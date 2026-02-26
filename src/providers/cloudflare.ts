import { execa } from "execa";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import type { TunnelProvider, TunnelConnectOptions, TunnelConnection } from "./types.js";

const CLOUDFLARED_DIR = join(homedir(), ".waytunnel", "bin");
const CLOUDFLARED_BIN = join(
  CLOUDFLARED_DIR,
  process.platform === "win32" ? "cloudflared.exe" : "cloudflared",
);

const TUNNEL_URL_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/;

export function getCloudflaredPath(): string {
  if (existsSync(CLOUDFLARED_BIN)) return CLOUDFLARED_BIN;
  return "cloudflared";
}

export const cloudflareProvider: TunnelProvider = {
  name: "Cloudflare Quick Tunnel",
  alias: "cloudflare",

  async isAvailable(): Promise<boolean> {
    try {
      await execa(getCloudflaredPath(), ["--version"]);
      return true;
    } catch {
      return false;
    }
  },

  async install(): Promise<boolean> {
    const { installCloudflared } = await import("../utils/install.js");
    return installCloudflared(CLOUDFLARED_DIR);
  },

  async connect(opts: TunnelConnectOptions): Promise<TunnelConnection> {
    const localUrl = `${opts.protocol ?? "http"}://${opts.hostname ?? "localhost"}:${opts.port}`;
    const binPath = getCloudflaredPath();
    const isNamed = !!opts.tunnel;

    // Named Tunnel: cloudflared tunnel --url <local> run <name>
    // Quick Tunnel: cloudflared tunnel --url <local>
    const args = isNamed
      ? ["tunnel", "--url", localUrl, "run", opts.tunnel!]
      : ["tunnel", "--url", localUrl];

    const child = execa(binPath, args, {
      reject: false,
    });

    const urlChangeCallbacks: Array<(url: string) => void> = [];
    const closeCallbacks: Array<(error?: Error) => void> = [];
    let currentUrl = "";

    let url: string;

    if (isNamed && opts.tunnelHostname) {
      // Named Tunnel: URL is the user-provided hostname
      url = `https://${opts.tunnelHostname}`;
      currentUrl = url;

      // Wait for cloudflared to register a connection before resolving
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error("Timeout waiting for Named Tunnel connection (30s)"));
        }, 30_000);

        const onData = (chunk: Buffer | string) => {
          const text = chunk.toString();
          if (/Connection.*registered|Registered tunnel connection/i.test(text)) {
            clearTimeout(timeout);
            resolve();
          }
        };

        child.stderr?.on("data", onData);
        child.stdout?.on("data", onData);

        child.catch((err: Error) => {
          clearTimeout(timeout);
          reject(new Error(`cloudflared exited unexpectedly: ${err.message}`));
        });
      });
    } else {
      // Quick Tunnel: parse the random URL from output
      url = await new Promise<string>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error("Timeout waiting for cloudflared tunnel URL (30s)"));
        }, 30_000);

        const onData = (chunk: Buffer | string) => {
          const text = chunk.toString();
          const match = TUNNEL_URL_RE.exec(text);
          if (match?.[0]) {
            clearTimeout(timeout);
            currentUrl = match[0];
            resolve(match[0]);
          }
        };

        child.stderr?.on("data", onData);
        child.stdout?.on("data", onData);

        child.catch((err: Error) => {
          clearTimeout(timeout);
          reject(new Error(`cloudflared exited unexpectedly: ${err.message}`));
        });
      });
    }

    // Monitor for URL changes (Quick Tunnel only)
    if (!isNamed) {
      child.stderr?.on("data", (chunk: Buffer) => {
        const text = chunk.toString();
        const match = TUNNEL_URL_RE.exec(text);
        if (match?.[0] && match[0] !== currentUrl) {
          currentUrl = match[0];
          for (const cb of urlChangeCallbacks) cb(match[0]);
        }
      });
    }

    child.on("exit", (code) => {
      const error = code !== 0 && code !== null ? new Error(`cloudflared exited with code ${code}`) : undefined;
      for (const cb of closeCallbacks) cb(error);
    });

    return {
      url,
      pid: child.pid,
      async close() {
        if (child.pid && !child.killed) {
          child.kill("SIGTERM");
          setTimeout(() => {
            if (!child.killed) child.kill("SIGKILL");
          }, 3000);
        }
      },
      onUrlChange(cb) {
        urlChangeCallbacks.push(cb);
      },
      onClose(cb) {
        closeCallbacks.push(cb);
      },
    };
  },
};
