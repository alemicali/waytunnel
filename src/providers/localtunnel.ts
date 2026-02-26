import localtunnel from "localtunnel";
import type { TunnelProvider, TunnelConnectOptions, TunnelConnection } from "./types.js";

export const localtunnelProvider: TunnelProvider = {
  name: "LocalTunnel",
  alias: "lt",

  async isAvailable(): Promise<boolean> {
    return true;
  },

  async connect(opts: TunnelConnectOptions): Promise<TunnelConnection> {
    const tunnel = await localtunnel({
      port: opts.port,
      local_host: opts.hostname ?? "localhost",
      subdomain: opts.subdomain,
    });

    const closeCallbacks: Array<(error?: Error) => void> = [];

    tunnel.on("close", () => {
      for (const cb of closeCallbacks) cb();
    });

    tunnel.on("error", (err: Error) => {
      for (const cb of closeCallbacks) cb(err);
    });

    return {
      url: tunnel.url,
      async close() {
        tunnel.close();
      },
      onClose(cb) {
        closeCallbacks.push(cb);
      },
    };
  },
};
