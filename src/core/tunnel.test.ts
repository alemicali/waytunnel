import { describe, it, expect } from "vitest";
import { getProvider } from "./tunnel.js";

describe("getProvider", () => {
  it("resolves cloudflare", () => {
    const provider = getProvider("cloudflare");
    expect(provider.alias).toBe("cloudflare");
  });

  it("resolves cf alias", () => {
    const provider = getProvider("cf");
    expect(provider.alias).toBe("cloudflare");
  });

  it("resolves localtunnel", () => {
    const provider = getProvider("localtunnel");
    expect(provider.alias).toBe("lt");
  });

  it("resolves lt alias", () => {
    const provider = getProvider("lt");
    expect(provider.alias).toBe("lt");
  });

  it("resolves ngrok", () => {
    const provider = getProvider("ngrok");
    expect(provider.alias).toBe("ngrok");
  });

  it("is case insensitive", () => {
    expect(getProvider("Cloudflare").alias).toBe("cloudflare");
    expect(getProvider("NGROK").alias).toBe("ngrok");
    expect(getProvider("LT").alias).toBe("lt");
  });

  it("throws for unknown provider", () => {
    expect(() => getProvider("unknown")).toThrow("Unknown tunnel provider");
  });

  it("throws with helpful message", () => {
    expect(() => getProvider("wireguard")).toThrow("cloudflare");
    expect(() => getProvider("wireguard")).toThrow("localtunnel");
    expect(() => getProvider("wireguard")).toThrow("ngrok");
  });
});
