import type { TunnelProvider, TunnelConnection, TunnelConnectOptions } from "../providers/types.js";
import { cloudflareProvider } from "../providers/cloudflare.js";
import { localtunnelProvider } from "../providers/localtunnel.js";
import { ngrokProvider } from "../providers/ngrok.js";

const providers: Record<string, TunnelProvider> = {
  cloudflare: cloudflareProvider,
  cf: cloudflareProvider,
  localtunnel: localtunnelProvider,
  lt: localtunnelProvider,
  ngrok: ngrokProvider,
};

export function getProvider(name: string): TunnelProvider {
  const provider = providers[name.toLowerCase()];
  if (!provider) {
    throw new Error(
      `Unknown tunnel provider: "${name}". Available: cloudflare (cf), localtunnel (lt), ngrok`,
    );
  }
  return provider;
}

export interface TunnelManagerOptions {
  providerName: string;
  port: number;
  hostname?: string;
  protocol?: "http" | "https";
  /** Cloudflare Named Tunnel name */
  tunnel?: string;
  /** Custom domain for Named Tunnel */
  tunnelHostname?: string;
  /** Requested subdomain for localtunnel */
  subdomain?: string;
  onUrl: (url: string) => void;
  onUrlChange?: (url: string) => void;
  onClose?: (error?: Error) => void;
  autoInstall?: boolean;
}

export async function startTunnel(opts: TunnelManagerOptions): Promise<TunnelConnection> {
  const provider = getProvider(opts.providerName);

  let available = await provider.isAvailable();
  if (!available && opts.autoInstall && provider.install) {
    available = await provider.install();
  }
  if (!available) {
    throw new Error(
      `Tunnel provider "${provider.name}" is not available. ` +
        (provider.install
          ? `Run: waytunnel install`
          : `Install "${provider.alias}" manually and ensure it's on your PATH.`),
    );
  }

  const connectOpts: TunnelConnectOptions = {
    port: opts.port,
    hostname: opts.hostname,
    protocol: opts.protocol,
    tunnel: opts.tunnel,
    tunnelHostname: opts.tunnelHostname,
    subdomain: opts.subdomain,
  };

  const connection = await provider.connect(connectOpts);
  opts.onUrl(connection.url);

  if (connection.onUrlChange) {
    connection.onUrlChange((newUrl) => {
      opts.onUrlChange?.(newUrl);
    });
  }

  if (connection.onClose) {
    connection.onClose((error) => {
      opts.onClose?.(error);
    });
  }

  return connection;
}
