import { describe, it, expect, vi } from "vitest";
import { createKeyboardManager } from "./keyboard.js";

describe("createKeyboardManager", () => {
  it("creates a manager with required methods", () => {
    const km = createKeyboardManager();
    expect(typeof km.start).toBe("function");
    expect(typeof km.stop).toBe("function");
    expect(typeof km.register).toBe("function");
  });

  it("registers actions without throwing", () => {
    const km = createKeyboardManager();
    expect(() => {
      km.register({ key: "q", description: "Quit", handler: () => {} });
      km.register({ key: "r", description: "Restart", handler: () => {} });
    }).not.toThrow();
  });

  it("can register multiple actions", () => {
    const km = createKeyboardManager();
    const handler1 = vi.fn();
    const handler2 = vi.fn();

    km.register({ key: "q", description: "Quit", handler: handler1 });
    km.register({ key: "r", description: "Restart", handler: handler2 });

    // Actions are registered (we can't easily trigger them without a TTY)
    expect(handler1).not.toHaveBeenCalled();
    expect(handler2).not.toHaveBeenCalled();
  });

  it("start and stop don't throw in non-TTY", () => {
    const km = createKeyboardManager();
    km.register({ key: "q", description: "Quit", handler: () => {} });

    // In test environment, stdin is not a TTY, so these should be no-ops
    expect(() => km.start()).not.toThrow();
    expect(() => km.stop()).not.toThrow();
  });

  it("double start doesn't throw", () => {
    const km = createKeyboardManager();
    expect(() => {
      km.start();
      km.start();
    }).not.toThrow();
    km.stop();
  });

  it("double stop doesn't throw", () => {
    const km = createKeyboardManager();
    km.start();
    expect(() => {
      km.stop();
      km.stop();
    }).not.toThrow();
  });
});
