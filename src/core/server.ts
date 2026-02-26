import { execaCommand, type ResultPromise } from "execa";

export interface ServerProcess {
  process: ResultPromise;
  pid: number | undefined;
  kill(): Promise<void>;
}

export interface SpawnServerOptions {
  command: string;
  cwd?: string;
  onStdout?: (data: string) => void;
  onStderr?: (data: string) => void;
  onExit?: (code: number | null) => void;
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function spawnServer(opts: SpawnServerOptions): ServerProcess {
  const child = execaCommand(opts.command, {
    cwd: opts.cwd ?? process.cwd(),
    stdout: "pipe",
    stderr: "pipe",
    reject: false,
    detached: true,
    env: {
      ...process.env,
      FORCE_COLOR: "1",
    },
  });

  if (child.stdout && opts.onStdout) {
    child.stdout.on("data", (chunk: Buffer) => opts.onStdout!(chunk.toString()));
  }
  if (child.stderr && opts.onStderr) {
    child.stderr.on("data", (chunk: Buffer) => opts.onStderr!(chunk.toString()));
  }
  if (opts.onExit) {
    child.on("exit", (code) => opts.onExit!(code));
  }

  return {
    process: child,
    pid: child.pid,
    async kill() {
      if (!child.pid) return;
      const pid = child.pid;

      // Send SIGTERM to the entire process group
      try {
        process.kill(-pid, "SIGTERM");
      } catch {
        try {
          process.kill(pid, "SIGTERM");
        } catch {
          return; // Already dead
        }
      }

      // Wait up to 3 seconds for graceful exit, then SIGKILL
      for (let i = 0; i < 15; i++) {
        await new Promise((r) => setTimeout(r, 200));
        if (!isAlive(pid)) return;
      }

      // Force kill the entire process group
      try {
        process.kill(-pid, "SIGKILL");
      } catch {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          // Already dead
        }
      }

      // Wait a bit more for SIGKILL to take effect
      for (let i = 0; i < 5; i++) {
        await new Promise((r) => setTimeout(r, 200));
        if (!isAlive(pid)) return;
      }
    },
  };
}
