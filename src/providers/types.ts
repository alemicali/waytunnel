export interface TunnelConnectOptions {
  port: number;
  hostname?: string;
  protocol?: "http" | "https";
  /** Cloudflare Named Tunnel name (requires prior login + create + route dns) */
  tunnel?: string;
  /** Custom domain for Named Tunnel (e.g. dev.example.com) */
  tunnelHostname?: string;
  /** Requested subdomain for localtunnel */
  subdomain?: string;
}

export interface TunnelConnection {
  url: string;
  pid?: number;
  close(): Promise<void>;
  onUrlChange?: (callback: (newUrl: string) => void) => void;
  onClose?: (callback: (error?: Error) => void) => void;
}

export interface TunnelProvider {
  readonly name: string;
  readonly alias: string;
  isAvailable(): Promise<boolean>;
  install?(): Promise<boolean>;
  connect(opts: TunnelConnectOptions): Promise<TunnelConnection>;
}
