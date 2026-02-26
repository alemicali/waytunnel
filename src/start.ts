import chalk from "chalk";
import ora from "ora";
import { detectProject } from "./core/detector.js";
import { spawnServer, type ServerProcess } from "./core/server.js";
import { startTunnel } from "./core/tunnel.js";
import { waitForPort, isPortInUse, findAvailablePort } from "./core/port.js";
import { addSession, removeSession, updateSession, type Session } from "./core/session.js";
import { loadWaytunnelConfig } from "./utils/config.js";
import {
  renderBanner,
  renderStatus,
  renderQRCode,
  renderKeyboardShortcuts,
  renderServerOutput,
  renderError,
} from "./ui/display.js";
import { createKeyboardManager, copyToClipboard, openBrowser } from "./ui/keyboard.js";
import { parsePortFromCommand } from "./cli.js";
import type { TunnelConnection } from "./providers/types.js";

export interface StartOptions {
  passthroughArgs: string[];
  port?: number;
  provider?: string;
  tag?: string;
  tunnel?: string;
  tunnelHostname?: string;
  subdomain?: string;
  showQR?: boolean;
}

export async function startInteractiveSession(opts: StartOptions): Promise<void> {
  const config = await loadWaytunnelConfig();
  const cwd = process.cwd();

  const isPassthrough = opts.passthroughArgs.length > 0;
  const isTunnelOnly = !isPassthrough && opts.port !== undefined;

  let command: string | undefined;
  let port: number;
  let projectType: string | undefined;
  let server: ServerProcess | undefined;
  let tunnel: TunnelConnection | undefined;
  let session: Session | undefined;
  let tunnelUrl = "";
  let restarting = false;

  const providerName = opts.provider ?? config.provider ?? "cloudflare";
  const keyboard = createKeyboardManager();

  // --- Determine command and port ---
  if (isPassthrough) {
    command = opts.passthroughArgs.join(" ");
    const parsedPort = opts.port ?? parsePortFromCommand(opts.passthroughArgs) ?? config.port ?? 3000;
    // If port is already in use, find the next available one
    port = (await isPortInUse(parsedPort)) ? await findAvailablePort(parsedPort + 1) : parsedPort;
    if (port !== parsedPort) {
      console.log(chalk.yellow(`  Port ${parsedPort} in use, using ${port}`));
    }
  } else if (isTunnelOnly) {
    port = opts.port!;
  } else {
    const detected = detectProject(cwd);
    projectType = detected.type;
    if (!detected.devCommand) {
      renderError("Could not detect project type. Use passthrough mode: waytunnel -- <command>");
      process.exit(1);
    }
    command = config.command ?? detected.devCommand;
    const defaultPort = opts.port ?? config.port ?? detected.defaultPort;
    // If port is already in use, find the next available one
    port = (await isPortInUse(defaultPort)) ? await findAvailablePort(defaultPort + 1) : defaultPort;
    if (port !== defaultPort) {
      console.log(chalk.yellow(`  Port ${defaultPort} in use, using ${port}`));
    }
    console.log(chalk.dim(`  Detected ${detected.type} project (${detected.packageManager})`));
  }

  // --- Banner ---
  console.log(renderBanner());

  // --- Cleanup ---
  let cleaningUp = false;
  async function cleanup(): Promise<void> {
    if (cleaningUp) return;
    cleaningUp = true;
    keyboard.stop();
    // Remove session first — it's a fast fs write that must complete
    // before the potentially slow tunnel/server shutdown.
    if (session) {
      try {
        await removeSession(session.id);
      } catch {
        /* ignore */
      }
    }
    if (tunnel) {
      try {
        await tunnel.close();
      } catch {
        /* ignore */
      }
    }
    if (server) {
      await server.kill();
    }
  }

  // --- Signal handlers ---
  for (const sig of ["SIGINT", "SIGTERM"] as const) {
    process.on(sig, async () => {
      console.log(chalk.dim(`\n  Received ${sig}, shutting down...`));
      await cleanup();
      process.exit(0);
    });
  }

  try {
    // --- Start dev server ---
    if (command) {
      const spinner = ora(`  Starting: ${chalk.cyan(command)}`).start();

      server = spawnServer({
        command,
        cwd,
        onStdout(data) {
          renderServerOutput(data);
        },
        onStderr(data) {
          renderServerOutput(data, "stderr");
        },
        onExit(code) {
          if (!restarting && !cleaningUp && code !== 0 && code !== null) {
            renderError(`Server exited with code ${code}`);
            cleanup().then(() => process.exit(1));
          }
        },
      });

      try {
        await waitForPort(port, { timeout: 60_000 });
        spinner.succeed(`  Server running on port ${chalk.cyan(String(port))}`);
      } catch {
        spinner.fail(`  Server failed to start on port ${port} within 60s`);
        await cleanup();
        process.exit(1);
      }
    } else {
      // Tunnel-only: verify port is active
      if (!(await isPortInUse(port))) {
        renderError(`Nothing is listening on port ${port}. Start your server first.`);
        process.exit(1);
      }
      console.log(chalk.green(`  Port ${port} is active`));
    }

    // --- Start tunnel ---
    const tunnelSpinner = ora(`  Connecting ${providerName} tunnel...`).start();

    tunnel = await startTunnel({
      providerName,
      port,
      tunnel: opts.tunnel,
      tunnelHostname: opts.tunnelHostname,
      subdomain: opts.subdomain,
      autoInstall: true,
      onUrl(url) {
        tunnelUrl = url;
        tunnelSpinner.succeed(`  Tunnel ready`);
      },
      onUrlChange(newUrl) {
        tunnelUrl = newUrl;
        console.log(chalk.yellow(`  Tunnel URL changed: ${chalk.green.bold(newUrl)}`));
        if (session) {
          updateSession(session.id, { tunnelUrl: newUrl }).catch(() => {});
        }
      },
      onClose(error) {
        if (error) {
          renderError(`Tunnel closed: ${error.message}`);
        }
      },
    });

    tunnelUrl = tunnel.url;

    // If SIGTERM/SIGINT arrived during startup, cleanup already ran — bail out.
    if (cleaningUp) return;

    // --- Register session ---
    session = await addSession({
      pid: process.pid,
      serverPid: server?.pid,
      tunnelPid: tunnel.pid,
      port,
      tunnelUrl: tunnel.url,
      command,
      tag: opts.tag,
      cwd,
      provider: providerName,
      startedAt: new Date().toISOString(),
    });

    // Guard against SIGTERM arriving during addSession()
    if (cleaningUp) {
      try { await removeSession(session.id); } catch { /* ignore */ }
      return;
    }

    // --- Display status ---
    console.log(
      renderStatus({
        port,
        tunnelUrl: tunnel.url,
        provider: providerName,
        command,
        projectType,
        tag: opts.tag,
      }),
    );

    // --- QR Code ---
    if (opts.showQR !== false) {
      const qr = await renderQRCode(tunnel.url);
      console.log(qr);
    }

    // --- Keyboard shortcuts ---
    console.log(renderKeyboardShortcuts());

    keyboard.register({
      key: "q",
      description: "Quit",
      async handler() {
        console.log(chalk.dim("\n  Shutting down..."));
        await cleanup();
        process.exit(0);
      },
    });

    keyboard.register({
      key: "r",
      description: "Restart server",
      async handler() {
        if (!command) {
          console.log(chalk.yellow("  No server to restart (tunnel-only mode)"));
          return;
        }
        console.log(chalk.yellow("  Restarting server..."));
        restarting = true;
        if (server) await server.kill();
        // Wait a moment for the port to be released
        await new Promise((r) => setTimeout(r, 500));
        server = spawnServer({
          command: command!,
          cwd,
          onStdout(data) {
            renderServerOutput(data);
          },
          onStderr(data) {
            renderServerOutput(data, "stderr");
          },
          onExit(code) {
            if (!restarting && !cleaningUp && code !== 0 && code !== null) {
              renderError(`Server exited with code ${code}`);
            }
          },
        });
        restarting = false;
        try {
          await waitForPort(port, { timeout: 60_000 });
          console.log(chalk.green("  Server restarted"));
        } catch {
          renderError("Server failed to restart");
        }
      },
    });

    keyboard.register({
      key: "c",
      description: "Copy tunnel URL",
      handler() {
        if (copyToClipboard(tunnelUrl)) {
          console.log(chalk.green("  Tunnel URL copied to clipboard"));
        } else {
          console.log(chalk.dim(`  ${tunnelUrl}`));
        }
      },
    });

    keyboard.register({
      key: "o",
      description: "Open in browser",
      handler() {
        openBrowser(tunnelUrl);
        console.log(chalk.dim("  Opening browser..."));
      },
    });

    keyboard.register({
      key: "return",
      description: "Show status",
      handler() {
        console.log(
          renderStatus({
            port,
            tunnelUrl,
            provider: providerName,
            command,
            projectType,
            tag: opts.tag,
          }),
        );
      },
    });

    keyboard.start();

    // Keep process alive
    await new Promise(() => {});
  } catch (error) {
    renderError(`${error}`);
    await cleanup();
    process.exit(1);
  }
}
