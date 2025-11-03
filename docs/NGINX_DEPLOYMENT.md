# Nginx Deployment Guide for Space Checkers

This guide explains how to deploy Space Checkers using nginx as a reverse proxy.

## Architecture

```
Client Browser
      ↓
nginx (port 80/443)
  ├── /space-checkers/ → Static React files
  └── /space-checkers/ws → WebSocket proxy to SpacetimeDB (port 3030)
```

## Prerequisites

- nginx installed on your server
- SpacetimeDB running on port 3030
- Node.js and npm/yarn for building the frontend

## Deployment Steps

### 1. Build the Frontend

Build the React application for production:

```bash
cd client
npm install
npm run build
```

This creates optimized static files in `client/dist/` with the correct base path `/space-checkers/`.

### 2. Configure Nginx

Copy the nginx configuration:

```bash
# Option 1: Include in main nginx.conf
sudo cp nginx.conf /etc/nginx/sites-available/space-checkers
sudo ln -s /etc/nginx/sites-available/space-checkers /etc/nginx/sites-enabled/

# Option 2: Add to existing nginx configuration
# Copy the server block from nginx.conf to your existing config
```

**Important:** Configuration is set for `starbase.stargazer-universe.ts.net`:
- `server_name` is already configured for your Tailscale domain
- `alias` path - Update if deploying to a different location
- For HTTPS, uncomment the SSL server block (Tailscale provides automatic certs)

### 3. Update Production WebSocket URI

The `client/.env.production` is already configured for your domain:

```bash
# For HTTP
VITE_SPACETIME_URI=ws://starbase.stargazer-universe.ts.net/space-checkers/ws

# For HTTPS (recommended with Tailscale)
VITE_SPACETIME_URI=wss://starbase.stargazer-universe.ts.net/space-checkers/ws
```

Then rebuild the frontend:
```bash
cd client
npm run build
```

### 4. Test Nginx Configuration

```bash
# Test configuration syntax
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx
# or
sudo nginx -s reload
```

### 5. Start SpacetimeDB

Ensure SpacetimeDB is running on port 3030:

```bash
# From project root
spacetime start

# Check if it's running
curl http://localhost:3030
```

## Verification

The service is accessible from multiple addresses:

1. **Tailscale network**: `http://starbase.stargazer-universe.ts.net/space-checkers/`
2. **Localhost**: `http://localhost/space-checkers/`
3. **Local network**: `http://192.168.86.50/space-checkers/` (or your server's LAN IP)
4. **Health check**: Add `/health` to any of the above URLs

Check browser console for WebSocket connection status.

## Multi-Host Access

The nginx configuration accepts connections from multiple sources:

- **Tailscale domain**: `starbase.stargazer-universe.ts.net` - accessible from Tailscale network
- **localhost**: `localhost` - accessible only on the server itself
- **LAN IP**: `192.168.86.50` - accessible from local network devices
- **Wildcard**: `_` - catches any other hostname/IP

All users connecting to the same SpacetimeDB instance will see the same game state in real-time.

### Important Notes

1. **WebSocket connections** work through nginx proxy regardless of access method
2. **Firewall**: Ensure port 80 is open for LAN access: `sudo ufw allow 80/tcp`
3. **HTTPS**: Only works with Tailscale domain (requires valid SSL cert)
4. **Local network users** must use your server's LAN IP (check with `hostname -I`)

## Development vs Production

### Development (local)
- Vite dev server on port 5173
- Direct WebSocket to `ws://localhost:3030`
- Use `.env` file

```bash
cd client
npm run dev
```

### Production (nginx)
- Nginx serves static files from `client/dist/`
- WebSocket proxied through nginx at `/space-checkers/ws`
- Use `.env.production` file

## Testing Multi-Host Access

Follow these steps to verify all access methods work correctly.

### 1. Test Localhost Access

On the server itself, run:

```bash
# Test HTTP response
curl -I http://localhost/space-checkers/

# Should return:
# HTTP/1.1 200 OK
# Server: nginx/1.24.0 (Ubuntu)
# Content-Type: text/html

# Test health endpoint
curl http://localhost/space-checkers/health

# Should return:
# healthy
```

Open in browser on the server:
```bash
# If you have a GUI on the server
xdg-open http://localhost/space-checkers/
```

### 2. Test Local Network (LAN) Access

From another device on the same network (laptop, phone, tablet):

**Step 1: Find the server's IP**
```bash
# On the server, run:
hostname -I | awk '{print $1}'

# Example output: 192.168.86.50
```

**Step 2: Check firewall**
```bash
# On the server, ensure port 80 is open:
sudo ufw status | grep 80

# If not shown, open it:
sudo ufw allow 80/tcp
```

**Step 3: Test from another device**

From your laptop/phone on the same WiFi network:

- Open browser to: `http://192.168.86.50/space-checkers/` (replace with your IP)
- You should see the Space Checkers game interface
- Check browser DevTools console (F12) for WebSocket connection messages

**Alternative CLI test:**
```bash
# From another computer on the network
curl -I http://192.168.86.50/space-checkers/
```

### 3. Test Tailscale Network Access

From any device connected to your Tailscale network:

```bash
# Test the endpoint
curl -I http://starbase.stargazer-universe.ts.net/space-checkers/

# Expected: HTTP/1.1 200 OK
```

Open in browser:
- Visit: `http://starbase.stargazer-universe.ts.net/space-checkers/`
- Works from anywhere on your Tailscale network (even outside your LAN)

### 4. Test WebSocket Connections

Open browser DevTools console (F12 → Console tab) and look for these messages:

✅ **Success indicators:**
```
🔌 Connecting to SpacetimeDB...
✅ Connected to SpacetimeDB
📡 Subscription to all tables initiated
✅ Event handlers set up successfully
```

❌ **Failure indicators:**
```
❌ Subscription error
WebSocket connection failed
```

### 5. Test Multi-Player Real-Time Sync

**Test that all users connect to the same game:**

1. **Open from localhost** (on server):
   - Browser: `http://localhost/space-checkers/`
   - Create/join a game

2. **Open from LAN** (laptop on same WiFi):
   - Browser: `http://192.168.86.50/space-checkers/`
   - You should see the same game list

3. **Open from Tailscale** (phone/tablet):
   - Browser: `http://starbase.stargazer-universe.ts.net/space-checkers/`
   - Same game list should appear

4. **Make a move on one device** - all other devices should update in real-time

### 6. Quick Test Script

Save this as `test-access.sh` on the server:

```bash
#!/bin/bash
echo "Testing Space Checkers multi-host access..."
echo ""

# Get server IP
IP=$(hostname -I | awk '{print $1}')

# Test localhost
echo "1. Testing localhost..."
if curl -s -o /dev/null -w "%{http_code}" http://localhost/space-checkers/ | grep -q "200"; then
    echo "   ✅ Localhost: http://localhost/space-checkers/"
else
    echo "   ❌ Localhost: FAILED"
fi

# Test LAN IP
echo "2. Testing LAN IP..."
if curl -s -o /dev/null -w "%{http_code}" http://$IP/space-checkers/ | grep -q "200"; then
    echo "   ✅ LAN: http://$IP/space-checkers/"
else
    echo "   ❌ LAN: FAILED"
fi

# Test Tailscale
echo "3. Testing Tailscale domain..."
if curl -s -o /dev/null -w "%{http_code}" http://starbase.stargazer-universe.ts.net/space-checkers/ | grep -q "200"; then
    echo "   ✅ Tailscale: http://starbase.stargazer-universe.ts.net/space-checkers/"
else
    echo "   ❌ Tailscale: FAILED"
fi

# Test SpacetimeDB
echo "4. Testing SpacetimeDB..."
if curl -s -o /dev/null -w "%{http_code}" http://localhost:3030 | grep -q "404"; then
    echo "   ✅ SpacetimeDB running on port 3030"
else
    echo "   ❌ SpacetimeDB: NOT RUNNING"
fi

echo ""
echo "Test complete!"
```

Run it:
```bash
chmod +x test-access.sh
./test-access.sh
```

### Expected Output

```
Testing Space Checkers multi-host access...

1. Testing localhost...
   ✅ Localhost: http://localhost/space-checkers/
2. Testing LAN IP...
   ✅ LAN: http://192.168.86.50/space-checkers/
3. Testing Tailscale domain...
   ✅ Tailscale: http://starbase.stargazer-universe.ts.net/space-checkers/
4. Testing SpacetimeDB...
   ✅ SpacetimeDB running on port 3030

Test complete!
```

## Troubleshooting

### 502 Bad Gateway
- SpacetimeDB is not running on port 3030
- Check: `curl http://localhost:3030`
- Start with: `spacetime start`

### WebSocket connection failed
- Check `.env.production` has correct URI
- Verify nginx WebSocket proxy configuration
- Check browser console for error messages
- Ensure firewall allows WebSocket connections

### Static files 404
- Verify `client/dist/` exists and has files
- Check `alias` path in nginx.conf matches dist location
- Rebuild frontend: `cd client && npm run build`

### Permission denied
- Nginx user needs read access to `client/dist/`
- Fix: `sudo chmod -R 755 /home/caavere/Projects/space-checkers/client/dist/`

## HTTPS Configuration (Recommended)

For Tailscale domains, HTTPS certificates are automatically provisioned. Enable HTTPS in nginx:

```bash
# Ensure Tailscale HTTPS is enabled
sudo tailscale cert starbase.stargazer-universe.ts.net

# This creates certificates at:
# /var/lib/tailscale/certs/starbase.stargazer-universe.ts.net.crt
# /var/lib/tailscale/certs/starbase.stargazer-universe.ts.net.key

# Uncomment the HTTPS server block in nginx.conf
# Then reload nginx
sudo nginx -t
sudo systemctl reload nginx
```

Then update `.env.production`:
```bash
VITE_SPACETIME_URI=wss://starbase.stargazer-universe.ts.net/space-checkers/ws
```

And rebuild:
```bash
cd client && npm run build
```

## Monitoring

Check nginx logs:
```bash
# Access log
sudo tail -f /var/log/nginx/access.log

# Error log
sudo tail -f /var/log/nginx/error.log
```

## Quick Reference

```bash
# Build frontend
cd client && npm run build

# Test nginx config
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx

# View logs
sudo tail -f /var/log/nginx/error.log

# Check SpacetimeDB status
spacetime status
```
