import net from "node:net";

export function isPortInUse(port: number, host = "localhost"): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.setTimeout(1000);
    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.on("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.on("error", () => {
      resolve(false);
    });
  });
}

export async function findAvailablePort(start = 3000, host = "localhost"): Promise<number> {
  for (let port = start; port < start + 100; port++) {
    if (!(await isPortInUse(port, host))) {
      return port;
    }
  }
  throw new Error(`No available port found in range ${start}-${start + 99}`);
}

export async function waitForPort(
  port: number,
  opts: { host?: string; timeout?: number; interval?: number } = {},
): Promise<void> {
  const { host = "localhost", timeout = 30_000, interval = 250 } = opts;
  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {
    if (await isPortInUse(port, host)) {
      return;
    }
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error(`Timeout waiting for port ${port} after ${timeout}ms`);
}
