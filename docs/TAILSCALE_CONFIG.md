# Tailscale Configuration for Space Checkers

## Overview

This document describes the Tailscale configuration for serving Space Checkers over HTTPS to the public internet using Tailscale Funnel.

## Architecture

```
Public Internet (HTTPS)
    ↓
Tailscale Funnel (port 443) - SSL/TLS termination + public exposure
    ↓ (plain HTTP)
nginx (port 80) - WebSocket proxy & static file server
    ↓
SpacetimeDB (port 3030) - Game server
```

## Current Configuration

### Tailscale Funnel (Final Working Solution)

Tailscale is configured to:
- Expose port 443 **publicly** via Funnel (not just to Tailnet)
- Terminate SSL/TLS encryption
- Forward plain HTTP to nginx on **port 80**

### Command

```bash
# Enable Funnel for public access on port 80
sudo tailscale funnel 80 on
```

**Important:** Using `tailscale funnel` instead of `tailscale serve` is critical for public access. Serve only works within your Tailnet, while Funnel exposes the service to the public internet.

### View Current Configuration

```bash
sudo tailscale funnel status
```

Expected output:
```
https://starbase.stargazer-universe.ts.net (Funnel on)
|-- / proxy http://localhost:80
```

## nginx Configuration

nginx listens on **port 80** (plain HTTP) and:
- Proxies WebSocket connections from `/v1/` to SpacetimeDB on port 3030
- Serves static files from `/home/caavere/Projects/space-checkers/client/dist/` at `/space-checkers/`
- Provides health check endpoint at `/space-checkers/health`

## Reset Configuration

To disable Tailscale Funnel:

```bash
sudo tailscale funnel 80 off
```

## Reconfigure from Scratch

If you need to reconfigure everything:

```bash
# 1. Ensure nginx is running and listening on port 80
sudo systemctl status nginx

# 2. Enable Tailscale Funnel for public access
sudo tailscale funnel 80 on

# 3. Verify Tailscale configuration
sudo tailscale funnel status

# 4. Test the connection
curl -I https://starbase.stargazer-universe.ts.net/space-checkers/
```

## Private Access Only (Tailnet-only)

If you want to restrict access to only your Tailnet (not public):

```bash
# Disable funnel
sudo tailscale funnel 80 off

# Enable serve (Tailnet-only)
sudo tailscale serve --bg 80

# Check status
sudo tailscale serve status
```

**Note:** This will only work for devices on your Tailscale network.

## Certificates

Tailscale automatically manages SSL/TLS certificates for `starbase.stargazer-universe.ts.net`:
- Certificates are stored in `/var/lib/tailscale/certs/`
- Auto-renewed by Tailscale
- Valid for the Tailscale domain only

## Ports Summary

| Port | Service | Protocol | Purpose |
|------|---------|----------|---------|
| 80 | nginx | HTTP | Serves static files and proxies WebSocket to SpacetimeDB |
| 443 | Tailscale Funnel | HTTPS | Public HTTPS endpoint (SSL termination, forwards to port 80) |
| 3030 | SpacetimeDB | WebSocket | Game server (internal only) |

## WebSocket Flow

1. Client constructs base URL: `wss://starbase.stargazer-universe.ts.net/space-checkers`
2. SpacetimeDB SDK strips path and connects to: `wss://starbase.stargazer-universe.ts.net/v1/database/checkers-game/subscribe`
3. Tailscale Funnel receives HTTPS request on port 443
4. Tailscale terminates SSL and forwards HTTP to nginx:80
5. nginx matches `/v1/` location and proxies to SpacetimeDB:3030
6. SpacetimeDB handles the WebSocket connection
7. WebSocket connection established end-to-end

**Key Insight:** The SpacetimeDB SDK ignores any path in the base URL and only uses `protocol://host`, then appends `/v1/database/...` directly. This is why nginx must proxy `/v1/` at the root level, not under `/space-checkers/v1/`.

## Troubleshooting

### Check if Tailscale Funnel is enabled
```bash
sudo tailscale funnel status
```

### Check if nginx is listening on port 80
```bash
sudo ss -tlnp | grep :80
```

### Check if SpacetimeDB is running
```bash
sudo ss -tlnp | grep :3030
```

### Check nginx logs
```bash
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Test WebSocket connection
```bash
# From browser console (replace with your domain)
new WebSocket('wss://starbase.stargazer-universe.ts.net/v1/database/checkers-game/subscribe')
```

### Common Issues

**"Site not accessible from public internet"**
- Using `tailscale serve` instead of `tailscale funnel`
- Solution: Run `sudo tailscale funnel 80 on`

**"WebSocket connection failed"**
- SpacetimeDB not running on port 3030
- nginx not proxying `/v1/` to SpacetimeDB
- Check nginx config has `location /v1/` that proxies to `http://localhost:3030`

**"502 Bad Gateway"**
- nginx not running or not listening on port 80
- SpacetimeDB not running on port 3030
- Check: `sudo systemctl status nginx` and verify SpacetimeDB is running

**"Funnel requires admin approval"**
- Check Tailscale admin console: https://login.tailscale.com/admin/machines
- May need to approve Funnel usage for your account/machine

## Related Files

- nginx config: `/etc/nginx/sites-available/space-checkers`
- nginx config (source): `/home/caavere/Projects/space-checkers/nginx.conf`
- Deployment script: `/home/caavere/Projects/space-checkers/deploy-nginx.sh`
