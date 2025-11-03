# WebSocket Connection Troubleshooting Guide

## Problem Summary

When deploying Space Checkers with nginx reverse proxy and Tailscale HTTPS, WebSocket connections from HTTPS clients were failing with the error:

```
WebSocket connection to 'wss://starbase.stargazer-universe.ts.net/...' failed
```

This document captures the troubleshooting process and solutions.

---

## Root Causes Identified

### 1. SpacetimeDB SDK Path Handling

**Issue:** The SpacetimeDB JavaScript SDK strips any path from the base WebSocket URL and only uses `protocol://host`, then appends `/v1/database/{module-name}/subscribe` directly.

**Example:**
- Client sets base URL: `wss://example.com/space-checkers/ws`
- SDK ignores `/space-checkers/ws` and connects to: `wss://example.com/v1/database/checkers-game/subscribe`

**Solution:** Configure nginx to proxy `/v1/` at the root level, not under a subpath.

```nginx
location /v1/ {
    proxy_pass http://localhost:3030;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    # ... other headers
}
```

**Updated client code:**
```typescript
// Before (doesn't work as expected):
const path = '/space-checkers/ws';

// After (correct):
const path = '/space-checkers';  // SDK will append /v1/... to the host, not this path
```

---

### 2. HTTPS Configuration Missing

**Issue:** nginx was only configured for HTTP (port 80), but browsers loading the page via HTTPS automatically upgrade WebSocket connections to `wss://` (secure WebSocket).

**Impact:** When users accessed `https://starbase.stargazer-universe.ts.net/`, the client tried to connect via `wss://`, but nginx had no HTTPS configuration to handle it.

**Initial Attempted Solution (didn't work):** Adding HTTPS server block on port 443.

**Problem:** Tailscale was already listening on port 443, causing a port conflict.

---

### 3. Tailscale Serve vs. Funnel

**Issue:** Initially used `tailscale serve` which only exposes services within the Tailnet (private Tailscale network).

**Impact:** The app worked fine for devices on the Tailscale network but was completely inaccessible from the public internet.

**Solution:** Use `tailscale funnel` instead of `tailscale serve` to expose the service publicly.

```bash
# Wrong (Tailnet-only):
sudo tailscale serve --bg 80

# Correct (Public access):
sudo tailscale funnel 80 on
```

---

## Final Working Architecture

```
Public Internet (Browser)
    ↓ HTTPS (wss://)
Tailscale Funnel (port 443)
    ↓ TLS termination, forwards plain HTTP
nginx (port 80)
    ↓ Proxies /v1/ → localhost:3030
SpacetimeDB (port 3030)
    ↓ WebSocket connection
Game Server
```

---

## Configuration Steps

### 1. nginx Configuration

**File:** `/etc/nginx/sites-available/space-checkers`

Key requirements:
- Listen on port 80 (plain HTTP)
- Proxy `/v1/` to SpacetimeDB on port 3030
- Include WebSocket upgrade headers
- Serve static files from `/space-checkers/` path

```nginx
server {
    listen 80;
    server_name starbase.stargazer-universe.ts.net;

    # Proxy SpacetimeDB WebSocket/API requests (MUST be before static files)
    location /v1/ {
        proxy_pass http://localhost:3030;
        proxy_http_version 1.1;

        # WebSocket upgrade headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        # Forward client info
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Long-lived WebSocket timeouts
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
    }

    # Serve static files
    location /space-checkers/ {
        alias /home/caavere/Projects/space-checkers/client/dist/;
        try_files $uri $uri/ /space-checkers/index.html;
        # ... gzip and cache headers
    }
}
```

**Critical Details:**
- The `/v1/` location MUST come before `/space-checkers/` to match WebSocket requests first
- Use `proxy_http_version 1.1` for WebSocket support
- Set both `Upgrade` and `Connection` headers for WebSocket upgrade
- Long timeouts (86400 seconds = 24 hours) for persistent connections

### 2. Tailscale Funnel

```bash
# Enable public HTTPS access on port 80
sudo tailscale funnel 80 on

# Verify it's enabled
sudo tailscale funnel status
```

Expected output:
```
https://starbase.stargazer-universe.ts.net (Funnel on)
|-- / proxy http://localhost:80
```

### 3. Client Code

**File:** `client/src/App.tsx`

```typescript
const getWebSocketURL = () => {
  const envUrl = import.meta.env.VITE_SPACETIME_URI;

  if (envUrl && envUrl.trim() !== '') {
    return envUrl;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const path = '/space-checkers';  // SDK will connect to /v1/... at root

  return `${protocol}//${host}${path}`;
};
```

**Important:** The path here is mainly for documentation. The SpacetimeDB SDK will strip it and connect to `/v1/database/...` at the root level.

---

## Debugging Steps Used

### 1. Check nginx logs

```bash
sudo tail -f /var/log/nginx/access.log
```

Look for:
- What URL is being requested
- What HTTP status code is returned
- Whether WebSocket upgrade is happening

**Key findings:**
```
GET /space-checkers/v1/database/checkers-game/subscribe HTTP/1.1" 200 298
```

Status 200 with HTML size (298 bytes) indicated nginx was serving the index.html file instead of proxying to SpacetimeDB.

### 2. Test SpacetimeDB directly

```bash
curl -I http://localhost:3030/v1/database/checkers-game/subscribe
```

Expected response should include:
```
HTTP/1.1 405 Method Not Allowed
spacetime-identity: ...
spacetime-identity-token: ...
```

This confirms SpacetimeDB is running and responding on port 3030.

### 3. Check listening ports

```bash
# Check if Tailscale is on port 443
sudo ss -tlnp | grep :443

# Check if nginx is on port 80
sudo ss -tlnp | grep :80

# Check if SpacetimeDB is on port 3030
sudo ss -tlnp | grep :3030
```

### 4. Browser Console Inspection

Open browser DevTools and look for:
- WebSocket connection attempts
- The exact URL being used
- Error messages

**Key insight:** The URL shown in the console revealed the SDK was stripping the path.

---

## Common Pitfalls

### ❌ Wrong: Proxying `/space-checkers/ws`

```nginx
location /space-checkers/ws {
    rewrite ^/space-checkers/ws(.*)$ $1 break;
    proxy_pass http://localhost:3030;
}
```

**Why it fails:** The SDK connects to `/v1/...`, not `/space-checkers/ws/v1/...`

### ❌ Wrong: Using port 443 for nginx

```nginx
server {
    listen 443 ssl;
    # ...
}
```

**Why it fails:** Tailscale is already listening on port 443, causing a port conflict.

### ❌ Wrong: Missing WebSocket headers

```nginx
location /v1/ {
    proxy_pass http://localhost:3030;
    # Missing: Upgrade and Connection headers!
}
```

**Why it fails:** Without upgrade headers, the connection won't be promoted to WebSocket.

### ❌ Wrong: Short timeouts

```nginx
# Default timeouts (usually 60 seconds)
proxy_read_timeout 60;
```

**Why it fails:** WebSocket connections are long-lived. Short timeouts cause disconnections.

### ❌ Wrong: Using `tailscale serve` for public access

```bash
sudo tailscale serve --bg 80
```

**Why it fails:** Serve only works within your Tailnet, not for public internet access.

---

## Testing the Fix

### 1. Test static file serving

```bash
curl https://starbase.stargazer-universe.ts.net/space-checkers/
```

Should return the HTML index file.

### 2. Test WebSocket connection

Open browser console and run:

```javascript
const ws = new WebSocket('wss://starbase.stargazer-universe.ts.net/v1/database/checkers-game/subscribe');
ws.onopen = () => console.log('✅ Connected!');
ws.onerror = (err) => console.error('❌ Error:', err);
```

Should see "✅ Connected!" after a moment.

### 3. Check nginx logs for successful WebSocket upgrade

```bash
sudo tail /var/log/nginx/access.log
```

Look for status 101 (Switching Protocols):
```
GET /v1/database/checkers-game/subscribe HTTP/1.1" 101
```

Status 101 indicates successful WebSocket upgrade.

---

## Lessons Learned

1. **WebSocket SDKs may strip URL paths** - Always test the actual URL being used, not just the base URL you configured.

2. **HTTPS requires special handling** - Can't just add SSL to nginx when Tailscale is already handling it.

3. **Tailscale Serve ≠ Tailscale Funnel** - Serve is for private Tailnet access, Funnel is for public internet.

4. **Order matters in nginx** - More specific locations (`/v1/`) must come before generic ones (`/space-checkers/`).

5. **WebSocket connections need specific headers** - `Upgrade` and `Connection` headers are required for WebSocket upgrade.

6. **Long timeouts for WebSockets** - Default HTTP timeouts (60s) will kill long-lived WebSocket connections.

7. **Test each layer independently** - Check SpacetimeDB directly, then nginx, then Tailscale, then from the internet.

---

## Related Documentation

- [TAILSCALE_CONFIG.md](TAILSCALE_CONFIG.md) - Tailscale configuration details
- [NGINX_DEPLOYMENT.md](NGINX_DEPLOYMENT.md) - nginx deployment guide
- [Tailscale Funnel Documentation](https://tailscale.com/kb/1223/funnel)
- [nginx WebSocket Proxying](http://nginx.org/en/docs/http/websocket.html)
