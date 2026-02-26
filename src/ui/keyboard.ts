import readline from "node:readline";
import { execFileSync, spawnSync } from "node:child_process";

export interface KeyboardAction {
  key: string;
  description: string;
  handler: () => void | Promise<void>;
}

export interface KeyboardManager {
  start(): void;
  stop(): void;
  register(action: KeyboardAction): void;
}

export function createKeyboardManager(): KeyboardManager {
  const actions = new Map<string, KeyboardAction>();
  let active = false;

  function handleKeypress(_str: string, key: readline.Key): void {
    if (!active) return;

    if (key.ctrl && key.name === "c") {
      const quitAction = actions.get("q");
      if (quitAction) {
        quitAction.handler();
      } else {
        process.exit(0);
      }
      return;
    }

    const actionKey = key.name ?? key.sequence ?? "";
    const action = actions.get(actionKey);
    if (action) {
      Promise.resolve(action.handler()).catch((err) => {
        process.stderr.write(`Error handling key "${actionKey}": ${err}\n`);
      });
    }
  }

  return {
    start() {
      if (active) return;
      active = true;

      if (process.stdin.isTTY) {
        readline.emitKeypressEvents(process.stdin);
        process.stdin.setRawMode(true);
        process.stdin.resume();
        process.stdin.on("keypress", handleKeypress);
      }
    },

    stop() {
      if (!active) return;
      active = false;

      if (process.stdin.isTTY) {
        process.stdin.removeListener("keypress", handleKeypress);
        process.stdin.setRawMode(false);
        process.stdin.pause();
      }
    },

    register(action: KeyboardAction) {
      actions.set(action.key, action);
    },
  };
}

export function copyToClipboard(text: string): boolean {
  try {
    const platform = process.platform;
    if (platform === "darwin") {
      spawnSync("pbcopy", [], { input: text, stdio: ["pipe", "ignore", "ignore"] });
    } else if (platform === "linux") {
      const result = spawnSync("xclip", ["-selection", "clipboard"], {
        input: text,
        stdio: ["pipe", "ignore", "ignore"],
      });
      if (result.status !== 0) {
        spawnSync("xsel", ["--clipboard"], { input: text, stdio: ["pipe", "ignore", "ignore"] });
      }
    } else if (platform === "win32") {
      spawnSync("clip", [], { input: text, stdio: ["pipe", "ignore", "ignore"] });
    }
    return true;
  } catch {
    return false;
  }
}

export function openBrowser(url: string): void {
  try {
    const platform = process.platform;
    if (platform === "darwin") execFileSync("open", [url]);
    else if (platform === "linux") execFileSync("xdg-open", [url]);
    else if (platform === "win32") execFileSync("cmd", ["/c", "start", "", url]);
  } catch {
    // Silently fail
  }
}
