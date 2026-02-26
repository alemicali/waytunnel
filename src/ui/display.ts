import chalk from "chalk";
import QRCode from "qrcode";
import type { Session } from "../core/session.js";

export function renderBanner(): string {
  return [
    "",
    chalk.bold.cyan("  waytunnel") + chalk.dim(" - dev on the go"),
    "",
  ].join("\n");
}

export function renderStatus(opts: {
  projectType?: string;
  port: number;
  tunnelUrl?: string;
  provider: string;
  command?: string;
  tag?: string;
}): string {
  const lines: string[] = [];

  if (opts.tag) {
    lines.push(chalk.dim("  Tag:      ") + chalk.magenta(opts.tag));
  }
  if (opts.command) {
    lines.push(chalk.dim("  Command:  ") + chalk.white(opts.command));
  }
  if (opts.projectType && opts.projectType !== "unknown") {
    lines.push(chalk.dim("  Project:  ") + chalk.white(opts.projectType));
  }
  lines.push(chalk.dim("  Local:    ") + chalk.cyan(`http://localhost:${opts.port}`));

  if (opts.tunnelUrl) {
    lines.push(chalk.dim("  Tunnel:   ") + chalk.green.bold(opts.tunnelUrl));
    lines.push(chalk.dim("  Provider: ") + chalk.white(opts.provider));
  } else {
    lines.push(chalk.dim("  Tunnel:   ") + chalk.yellow("connecting..."));
  }

  lines.push("");
  return lines.join("\n");
}

export async function renderQRCode(url: string): Promise<string> {
  const qr = await QRCode.toString(url, {
    type: "terminal",
    small: true,
    errorCorrectionLevel: "Q",
    margin: 2,
  });
  return qr;
}

export function renderKeyboardShortcuts(): string {
  return [
    chalk.dim("  Shortcuts:"),
    chalk.dim("    ") + chalk.bold("q") + chalk.dim("  quit    ") +
    chalk.bold("r") + chalk.dim("  restart    ") +
    chalk.bold("c") + chalk.dim("  copy URL    ") +
    chalk.bold("o") + chalk.dim("  open browser"),
    "",
  ].join("\n");
}

export function renderServerOutput(data: string, prefix = "server"): void {
  const lines = data.split("\n").filter(Boolean);
  for (const line of lines) {
    process.stdout.write(chalk.dim(`  [${prefix}] `) + line + "\n");
  }
}

export function renderError(message: string): void {
  process.stderr.write(chalk.red.bold("  ERROR: ") + chalk.red(message) + "\n");
}

export function renderSessionTable(sessions: Session[]): string {
  if (sessions.length === 0) {
    return chalk.dim("  No active sessions.\n");
  }

  const hasTag = sessions.some((s) => s.tag);

  const header = hasTag
    ? "  ID       Tag          Port   Provider     Tunnel URL                                    Command"
    : "  ID       Port   Provider     Tunnel URL                                    Command";
  const lines: string[] = [
    chalk.bold(header),
    chalk.dim("  " + "-".repeat(hasTag ? 107 : 95)),
  ];

  for (const s of sessions) {
    const id = chalk.cyan(s.id.padEnd(8));
    const tag = hasTag ? chalk.magenta((s.tag ?? "").padEnd(12)) : "";
    const port = String(s.port).padEnd(6);
    const provider = s.provider.padEnd(12);
    const url = (s.tunnelUrl ?? chalk.dim("connecting...")).substring(0, 45).padEnd(45);
    const cmd = chalk.dim(s.command ?? "-");
    lines.push(hasTag ? `  ${id} ${tag} ${port} ${provider} ${url} ${cmd}` : `  ${id} ${port} ${provider} ${url} ${cmd}`);
  }

  lines.push("");
  return lines.join("\n");
}
