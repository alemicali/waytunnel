declare module "localtunnel" {
  import { EventEmitter } from "node:events";

  interface TunnelOptions {
    port: number;
    local_host?: string;
    subdomain?: string;
    host?: string;
  }

  interface Tunnel extends EventEmitter {
    url: string;
    close(): void;
  }

  function localtunnel(opts: TunnelOptions): Promise<Tunnel>;
  export default localtunnel;
}
