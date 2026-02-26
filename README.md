# waytunnel

**Dev tunnel for mobile testing, PWA development, and coding on the go.**

Expose any local dev server with an HTTPS tunnel and QR code. Test on your phone, develop PWAs with real HTTPS, or code from anywhere. One command.

```bash
npx waytunnel
```

```
  waytunnel - dev on the go

  Detected vite project (bun)
  Local:    http://localhost:5173
  Tunnel:   https://random-name.trycloudflare.com
  Provider: cloudflare

  █▀▀▀▀▀▀▀█ ▀▀▀█▀█ █▀▀▀▀▀▀▀█
  █ █▀▀▀█ █ █▀██▀▀ █ █▀▀▀█ █
  █ █   █ █ ▀█▀▀█▀ █ █   █ █
  █ ▀▀▀▀▀ █ █ █ █  █ ▀▀▀▀▀ █
  █▀▀▀█▀█▀▀ ▀ ▀█▀▀ ▀▀█▀▀▀▀▀
  ▀██▀▀ █▀█▀▀█ ▀▀ █▀▀▀█▀▀█▀
  █▀▀▀▀▀▀▀█ █▀▀█▀ █ █ ▀ █▀█
  █ █▀▀▀█ █  ▀█▀█▀ ▀▀▀█▀ ▀▀
  █ █   █ █ ▀▀▀ ▀█ ██▀▀█▀▀█
  █ ▀▀▀▀▀ █ █▀ █▀  ▀▀█▀█▀▀▀
  ▀▀▀▀▀▀▀▀▀ ▀▀▀ ▀▀ ▀▀▀▀▀▀▀▀

  Shortcuts:
    q  quit    r  restart    c  copy URL    o  open browser
```

## Install

```bash
# Use directly
npx waytunnel

# Or install globally
npm i -g waytunnel
```

## Usage

### Auto-detect (reads your package.json)

```bash
waytunnel
```

Detects Vite, Next.js, Astro, Remix, Hono, or any project with a `dev` script.

### Passthrough — run any command

```bash
waytunnel -- bun dev --port 3000
waytunnel -- python -m http.server 8080
waytunnel -- cargo leptos serve
waytunnel -- php artisan serve
```

Everything after `--` is your command. waytunnel parses the port and tunnels it.

### Tunnel-only — expose an existing server

```bash
waytunnel --port 4000
```

### Choose a tunnel provider

```bash
waytunnel --provider cloudflare   # default, free, no account
waytunnel --provider lt           # localtunnel, free, no account
waytunnel --provider ngrok        # requires account + authtoken
```

### Named Tunnel — fixed custom domain

Quick Tunnels generate a random `*.trycloudflare.com` subdomain each time. For a **permanent URL on your own domain**, use a Cloudflare Named Tunnel.

**One-time setup** (free Cloudflare account required):

```bash
# 1. Login to Cloudflare
cloudflared tunnel login

# 2. Create a Named Tunnel
cloudflared tunnel create mydev

# 3. Route your domain to the tunnel
cloudflared tunnel route dns mydev dev.example.com
```

**Then use it with waytunnel:**

```bash
waytunnel --tunnel mydev --hostname dev.example.com -- npm run dev
```

The tunnel URL will always be `https://dev.example.com`.

### LocalTunnel subdomain

Request a specific subdomain with localtunnel (not guaranteed if taken):

```bash
waytunnel --provider lt --subdomain myapp -- npm run dev
# → https://myapp.loca.lt
```

## Session Manager

waytunnel tracks active sessions so you can manage multiple tunnels.

```bash
# List active sessions
waytunnel ls

  ID       Port   Provider     Tunnel URL                                    Command
  -------------------------------------------------------------------------------------------------
  a1b2c3d4 5173   cloudflare   https://abc-xyz.trycloudflare.com             bun dev
  e5f6g7h8 3000   lt           https://wild-fish-22.loca.lt                  npm run dev

# Stop by port or session ID
waytunnel stop 5173
waytunnel stop a1b2c3d4

# Stop all
waytunnel stop --all
```

Sessions auto-clean when processes die — no stale entries.

## Keyboard Shortcuts

While running:

| Key | Action |
|-----|--------|
| `q` | Quit (clean shutdown) |
| `r` | Restart dev server |
| `c` | Copy tunnel URL to clipboard |
| `o` | Open tunnel URL in browser |
| `Enter` | Show status |

## Config File (optional)

Create `waytunnel.config.ts` in your project root:

```ts
export default {
  provider: "cloudflare",
  port: 3000,
  command: "bun dev",
};
```

## Pre-install cloudflared

```bash
waytunnel install
```

Downloads the `cloudflared` binary to `~/.waytunnel/bin/`.

## Framework Configuration

Cloudflare Quick Tunnels serve your app from `*.trycloudflare.com`. Most dev servers block requests from unknown hosts by default. You need to allow the tunnel domain in your framework config.

### Vite

```ts
// vite.config.ts
export default defineConfig({
  server: {
    allowedHosts: [".trycloudflare.com"],
  },
});
```

### Next.js

```js
// next.config.js
module.exports = {
  allowedDevHosts: ["*.trycloudflare.com"],
};
```

Or set the environment variable:

```bash
HOSTNAME=0.0.0.0 waytunnel
```

### Hono (with @hono/vite-dev-server)

If using Vite as the dev server, same as Vite above. If running standalone:

```ts
// No config needed — Hono doesn't enforce host checks by default.
```

### Astro

```ts
// astro.config.mjs
export default defineConfig({
  server: { host: true },
  vite: {
    server: {
      allowedHosts: [".trycloudflare.com"],
    },
  },
});
```

### Remix (with Vite)

```ts
// vite.config.ts
export default defineConfig({
  server: {
    allowedHosts: [".trycloudflare.com"],
  },
  plugins: [remix()],
});
```

### Nuxt

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  vite: {
    server: {
      allowedHosts: [".trycloudflare.com"],
    },
  },
});
```

### SvelteKit

```ts
// vite.config.ts
export default defineConfig({
  server: {
    allowedHosts: [".trycloudflare.com"],
  },
  plugins: [sveltekit()],
});
```

### Angular

```json
// angular.json → serve → options
{
  "allowedHosts": [".trycloudflare.com"]
}
```

### Django

```python
# settings.py
ALLOWED_HOSTS = ["localhost", ".trycloudflare.com"]
```

### Laravel

```env
# .env
APP_URL=https://your-subdomain.trycloudflare.com
SESSION_DOMAIN=.trycloudflare.com
```

> **Tip:** If using localtunnel (`--provider lt`), replace `.trycloudflare.com` with `.loca.lt`.

## How It Works

1. Detects your project type and package manager
2. Spawns your dev server (or uses an existing one)
3. Waits for the port to be ready
4. Starts a Cloudflare Quick Tunnel (free, no account needed)
5. Displays the HTTPS URL + QR code
6. Manages the session for multi-tunnel workflows

## License

MIT
