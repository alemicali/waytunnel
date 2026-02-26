import { execa } from "execa";
import type { TunnelProvider, TunnelConnectOptions, TunnelConnection } from "./types.js";

const NGROK_URL_RE = /https:\/\/[a-z0-9-]+\.ngrok-free\.app/;

export const ngrokProvider: TunnelProvider = {
  name: "ngrok",
  alias: "ngrok",

  async isAvailable(): Promise<boolean> {
    try {
      await execa("ngrok", ["version"]);
      return true;
    } catch {
      return false;
    }
  },

  async connect(opts: TunnelConnectOptions): Promise<TunnelConnection> {
    const child = execa("ngrok", ["http", opts.port.toString(), "--log", "stdout", "--log-format", "json"], {
      reject: false,
      stdout: "pipe",
      stderr: "pipe",
    });

    const closeCallbacks: Array<(error?: Error) => void> = [];

    const url = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("Timeout waiting for ngrok tunnel URL (30s)"));
      }, 30_000);

      const onData = (chunk: Buffer | string) => {
        const text = chunk.toString();
        for (const line of text.split("\n").filter(Boolean)) {
          try {
            const log = JSON.parse(line) as { url?: string; msg?: string };
            if (log.url && log.msg === "started tunnel") {
              clearTimeout(timeout);
              resolve(log.url);
              return;
            }
          } catch {
            const match = NGROK_URL_RE.exec(line);
            if (match?.[0]) {
              clearTimeout(timeout);
              resolve(match[0]);
              return;
            }
          }
        }
      };

      child.stdout?.on("data", onData);
      child.stderr?.on("data", onData);

      child.catch((err: Error) => {
        clearTimeout(timeout);
        reject(new Error(`ngrok exited unexpectedly: ${err.message}`));
      });
    });

    child.on("exit", (code) => {
      const error = code !== 0 && code !== null ? new Error(`ngrok exited with code ${code}`) : undefined;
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
      onClose(cb) {
        closeCallbacks.push(cb);
      },
    };
  },
};
