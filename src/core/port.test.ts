import { describe, it, expect, afterEach } from "vitest";
import net from "node:net";
import { isPortInUse, findAvailablePort, waitForPort } from "./port.js";

describe("isPortInUse", () => {
  let server: net.Server | null = null;

  afterEach(() => {
    if (server) {
      server.close();
      server = null;
    }
  });

  it("returns false for unused port", async () => {
    const result = await isPortInUse(19999);
    expect(result).toBe(false);
  });

  it("returns true for port with active server", async () => {
    const port = 19876;
    server = net.createServer();
    await new Promise<void>((resolve) => {
      server!.listen(port, "localhost", () => resolve());
    });
    const result = await isPortInUse(port);
    expect(result).toBe(true);
  });
});

describe("findAvailablePort", () => {
  let server: net.Server | null = null;

  afterEach(() => {
    if (server) {
      server.close();
      server = null;
    }
  });

  it("returns the start port when available", async () => {
    const port = await findAvailablePort(19800);
    expect(port).toBe(19800);
  });

  it("skips occupied ports", async () => {
    const port = 19801;
    server = net.createServer();
    await new Promise<void>((resolve) => {
      server!.listen(port, "localhost", () => resolve());
    });
    const available = await findAvailablePort(port);
    expect(available).toBe(port + 1);
  });
});

describe("waitForPort", () => {
  let server: net.Server | null = null;

  afterEach(() => {
    if (server) {
      server.close();
      server = null;
    }
  });

  it("resolves immediately if port is already listening", async () => {
    const port = 19802;
    server = net.createServer();
    await new Promise<void>((resolve) => {
      server!.listen(port, "localhost", () => resolve());
    });
    await expect(waitForPort(port, { timeout: 2000 })).resolves.toBeUndefined();
  });

  it("waits for port to become available", async () => {
    const port = 19803;
    // Start server after 300ms
    setTimeout(() => {
      server = net.createServer();
      server.listen(port, "localhost");
    }, 300);
    await expect(
      waitForPort(port, { timeout: 5000, interval: 100 }),
    ).resolves.toBeUndefined();
  });

  it("throws on timeout when port never opens", async () => {
    await expect(
      waitForPort(19804, { timeout: 500, interval: 100 }),
    ).rejects.toThrow("Timeout");
  });
});
