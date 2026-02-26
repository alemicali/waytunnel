import { loadConfig } from "c12";

export interface WaytunnelConfig {
  provider?: "cloudflare" | "localtunnel" | "ngrok";
  port?: number;
  command?: string;
}

const defaults: WaytunnelConfig = {
  provider: "cloudflare",
};

export async function loadWaytunnelConfig(cwd?: string): Promise<WaytunnelConfig> {
  const { config } = await loadConfig<WaytunnelConfig>({
    name: "waytunnel",
    cwd: cwd ?? process.cwd(),
    defaults,
  });
  return config ?? defaults;
}
