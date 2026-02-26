import { describe, it, expect } from "vitest";
import { cloudflareProvider } from "./cloudflare.js";
import { localtunnelProvider } from "./localtunnel.js";
import { ngrokProvider } from "./ngrok.js";

describe("cloudflareProvider", () => {
  it("has correct name and alias", () => {
    expect(cloudflareProvider.name).toBe("Cloudflare Quick Tunnel");
    expect(cloudflareProvider.alias).toBe("cloudflare");
  });

  it("has install method", () => {
    expect(cloudflareProvider.install).toBeDefined();
    expect(typeof cloudflareProvider.install).toBe("function");
  });

  it("has connect method", () => {
    expect(typeof cloudflareProvider.connect).toBe("function");
  });

  it("isAvailable returns boolean", async () => {
    const result = await cloudflareProvider.isAvailable();
    expect(typeof result).toBe("boolean");
  });
});

describe("localtunnelProvider", () => {
  it("has correct name and alias", () => {
    expect(localtunnelProvider.name).toBe("LocalTunnel");
    expect(localtunnelProvider.alias).toBe("lt");
  });

  it("is always available (bundled)", async () => {
    const result = await localtunnelProvider.isAvailable();
    expect(result).toBe(true);
  });

  it("has no install method", () => {
    expect(localtunnelProvider.install).toBeUndefined();
  });
});

describe("ngrokProvider", () => {
  it("has correct name and alias", () => {
    expect(ngrokProvider.name).toBe("ngrok");
    expect(ngrokProvider.alias).toBe("ngrok");
  });

  it("has no install method", () => {
    expect(ngrokProvider.install).toBeUndefined();
  });

  it("isAvailable returns boolean", async () => {
    const result = await ngrokProvider.isAvailable();
    expect(typeof result).toBe("boolean");
  });
});
