import { defineCommand } from "citty";

// Passthrough args (everything after "--") extracted before citty routing
let _passthroughArgs: string[] = [];
export function setPassthroughArgs(args: string[]): void {
  _passthroughArgs = args;
}
export function getPassthroughArgs(): string[] {
  return _passthroughArgs;
}

export function parsePortFromCommand(args: string[]): number | undefined {
  const joined = args.join(" ");

  // --port 3000 or --port=3000
  const portFlag = /--port[= ](\d+)/.exec(joined);
  if (portFlag?.[1]) return parseInt(portFlag[1], 10);

  // -p 3000
  const pFlag = /-p[= ](\d+)/.exec(joined);
  if (pFlag?.[1]) return parseInt(pFlag[1], 10);

  // Last bare number in valid port range (e.g., "python -m http.server 8080")
  for (let i = args.length - 1; i >= 0; i--) {
    const num = parseInt(args[i]!, 10);
    if (!isNaN(num) && num >= 1024 && num <= 65535) {
      return num;
    }
  }

  return undefined;
}

const stopCommand = defineCommand({
  meta: {
    name: "stop",
    description: "Stop a waytunnel session",
  },
  args: {
    target: {
      type: "positional",
      description: "Session ID or port number",
      required: false,
    },
    all: {
      type: "boolean",
      description: "Stop all sessions",
      default: false,
    },
  },
  async run({ args }) {
    const { listSessions, findSession, removeSession } = await import("./core/session.js");
    const chalk = (await import("chalk")).default;

    if (args.all) {
      const sessions = await listSessions();
      for (const session of sessions) {
        for (const pid of [session.serverPid, session.tunnelPid, session.pid]) {
          if (pid) {
            try {
              process.kill(pid, "SIGTERM");
            } catch {
              /* already dead */
            }
          }
        }
        await removeSession(session.id);
        console.log(chalk.yellow(`  Stopped session ${session.id} (port ${session.port})`));
      }
      if (sessions.length === 0) {
        console.log(chalk.dim("  No active sessions."));
      }
      return;
    }

    if (!args.target) {
      console.error(chalk.red("  Specify a session ID or port, or use --all"));
      process.exit(1);
    }

    const session = await findSession(args.target);
    if (!session) {
      console.error(chalk.red(`  No session found matching "${args.target}"`));
      process.exit(1);
    }

    for (const pid of [session.serverPid, session.tunnelPid, session.pid]) {
      if (pid) {
        try {
          process.kill(pid, "SIGTERM");
        } catch {
          /* already dead */
        }
      }
    }
    await removeSession(session.id);
    console.log(chalk.yellow(`  Stopped session ${session.id} (port ${session.port})`));
  },
});

const lsCommand = defineCommand({
  meta: {
    name: "ls",
    description: "List active waytunnel sessions",
  },
  async run() {
    const { listSessions } = await import("./core/session.js");
    const { renderSessionTable, renderBanner } = await import("./ui/display.js");

    console.log(renderBanner());
    const sessions = await listSessions();
    console.log(renderSessionTable(sessions));
  },
});

const qrCommand = defineCommand({
  meta: {
    name: "qr",
    description: "Show QR code and tunnel URL for an active session",
  },
  args: {
    target: {
      type: "positional",
      description: "Session ID or port number (shows first active session if omitted)",
      required: false,
    },
  },
  async run({ args }) {
    const { findSession, listSessions } = await import("./core/session.js");
    const { renderQRCode, renderBanner } = await import("./ui/display.js");
    const chalk = (await import("chalk")).default;

    let session;
    if (args.target) {
      session = await findSession(args.target as string);
    } else {
      const sessions = await listSessions();
      session = sessions[0];
    }

    if (!session) {
      console.error(chalk.red("  No active session found."));
      process.exit(1);
    }

    if (!session.tunnelUrl) {
      console.error(chalk.red(`  Session ${session.id} has no tunnel URL yet.`));
      process.exit(1);
    }

    console.log(renderBanner());
    if (session.tag) {
      console.log(chalk.dim("  Tag:      ") + chalk.magenta(session.tag));
    }
    console.log(chalk.dim("  Tunnel:   ") + chalk.green.bold(session.tunnelUrl));
    console.log(chalk.dim("  Port:     ") + chalk.cyan(String(session.port)));
    if (session.command) {
      console.log(chalk.dim("  Command:  ") + chalk.white(session.command));
    }
    console.log("");
    const qr = await renderQRCode(session.tunnelUrl);
    console.log(qr);
  },
});

const installCommand = defineCommand({
  meta: {
    name: "install",
    description: "Install tunnel provider binaries (cloudflared)",
  },
  args: {
    provider: {
      type: "positional",
      description: "Provider to install (default: cloudflare)",
      required: false,
    },
  },
  async run({ args }) {
    const ora = (await import("ora")).default;
    const chalk = (await import("chalk")).default;
    const { getProvider } = await import("./core/tunnel.js");

    const providerName = (args.provider as string | undefined) ?? "cloudflare";
    const provider = getProvider(providerName);

    if (!provider.install) {
      console.log(chalk.yellow(`  Provider "${provider.name}" does not require installation.`));
      return;
    }

    const spinner = ora(`  Installing ${provider.name}...`).start();
    try {
      const success = await provider.install();
      if (success) {
        spinner.succeed(`  ${provider.name} installed successfully`);
      } else {
        spinner.fail(`  Failed to install ${provider.name}`);
      }
    } catch (error) {
      spinner.fail(`  Failed to install ${provider.name}: ${error}`);
      process.exit(1);
    }
  },
});

export const mainCommand = defineCommand({
  meta: {
    name: "waytunnel",
    version: "0.1.0",
    description: "Dev tunnel for vibe coding on the go",
  },
  args: {
    port: {
      type: "string",
      alias: "p",
      description: "Port to tunnel",
    },
    provider: {
      type: "string",
      description: "Tunnel provider: cloudflare (default), lt, ngrok",
    },
    tag: {
      type: "string",
      alias: "t",
      description: "Label for this session (shown in ls, usable with stop/qr)",
    },
    tunnel: {
      type: "string",
      description: "Cloudflare Named Tunnel name (requires --hostname)",
    },
    hostname: {
      type: "string",
      description: "Custom domain for Named Tunnel (e.g. dev.example.com)",
    },
    subdomain: {
      type: "string",
      description: "Requested subdomain for localtunnel (e.g. myapp → myapp.loca.lt)",
    },
    "no-qr": {
      type: "boolean",
      description: "Disable QR code display",
      default: false,
    },
  },
  subCommands: {
    stop: stopCommand,
    ls: lsCommand,
    qr: qrCommand,
    install: installCommand,
  },
  async run({ args, rawArgs }) {
    // Don't run main command if a subcommand was invoked
    const subcommands = ["stop", "ls", "qr", "install"];
    if (rawArgs.some((a) => subcommands.includes(a))) {
      return;
    }

    // Catch typos like -ls, --ls, -stop, etc.
    const knownFlags = ["--port", "-p", "--provider", "--tag", "-t", "--tunnel", "--hostname", "--subdomain", "--no-qr", "--help", "-h", "--version", "--"];
    for (const arg of rawArgs) {
      if (arg.startsWith("-")) {
        // Check if it looks like a mistyped subcommand
        const stripped = arg.replace(/^-+/, "");
        if (subcommands.includes(stripped)) {
          const chalk = (await import("chalk")).default;
          console.error(chalk.red(`  Unknown flag "${arg}". Did you mean: waytunnel ${stripped}`));
          process.exit(1);
        }
        // Check for unknown flags (skip -- separator)
        if (arg !== "--" && !knownFlags.some((f) => arg.startsWith(f))) {
          const chalk = (await import("chalk")).default;
          console.error(chalk.red(`  Unknown option: ${arg}`));
          console.error(chalk.dim(`  Run waytunnel --help for usage info`));
          process.exit(1);
        }
      }
    }

    // Validate --tunnel / --hostname pairing
    const chalk = (await import("chalk")).default;
    if (args.tunnel && !args.hostname) {
      console.error(chalk.red("  --tunnel requires --hostname (your custom domain, e.g. dev.example.com)"));
      process.exit(1);
    }
    if (args.hostname && !args.tunnel) {
      console.error(chalk.red("  --hostname requires --tunnel (your Named Tunnel name)"));
      process.exit(1);
    }

    const { startInteractiveSession } = await import("./start.js");

    const passthroughArgs = getPassthroughArgs();

    await startInteractiveSession({
      passthroughArgs,
      port: args.port ? parseInt(args.port, 10) : undefined,
      provider: args.provider as string | undefined,
      tag: args.tag as string | undefined,
      tunnel: args.tunnel as string | undefined,
      tunnelHostname: args.hostname as string | undefined,
      subdomain: args.subdomain as string | undefined,
      showQR: !args["no-qr"],
    });
  },
});
