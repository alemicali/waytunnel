import { describe, it, expect } from "vitest";
import { parsePortFromCommand } from "../cli.js";

describe("parsePortFromCommand", () => {
  it("parses --port 3000", () => {
    expect(parsePortFromCommand(["bun", "dev", "--port", "3000"])).toBe(3000);
  });

  it("parses --port=3000", () => {
    expect(parsePortFromCommand(["vite", "--port=5173"])).toBe(5173);
  });

  it("parses -p 8080", () => {
    expect(parsePortFromCommand(["node", "server.js", "-p", "8080"])).toBe(8080);
  });

  it("parses -p=4000", () => {
    expect(parsePortFromCommand(["node", "server.js", "-p=4000"])).toBe(4000);
  });

  it("parses trailing bare number (python http.server)", () => {
    expect(parsePortFromCommand(["python", "-m", "http.server", "8080"])).toBe(8080);
  });

  it("parses trailing bare number (php artisan)", () => {
    expect(parsePortFromCommand(["php", "artisan", "serve", "--port", "8000"])).toBe(8000);
  });

  it("ignores numbers below 1024 (not valid ports)", () => {
    expect(parsePortFromCommand(["node", "server.js", "3"])).toBeUndefined();
  });

  it("ignores numbers above 65535", () => {
    expect(parsePortFromCommand(["node", "server.js", "70000"])).toBeUndefined();
  });

  it("returns undefined when no port found", () => {
    expect(parsePortFromCommand(["bun", "dev"])).toBeUndefined();
  });

  it("returns undefined for empty args", () => {
    expect(parsePortFromCommand([])).toBeUndefined();
  });

  it("--port takes priority over trailing number", () => {
    expect(parsePortFromCommand(["server", "--port", "4000", "8080"])).toBe(4000);
  });

  it("parses port from complex command", () => {
    expect(
      parsePortFromCommand(["npx", "vite", "--host", "0.0.0.0", "--port", "5174"]),
    ).toBe(5174);
  });
});
