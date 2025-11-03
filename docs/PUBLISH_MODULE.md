# Publishing the SpacetimeDB Module

## Current Status

✅ **SpacetimeDB is running** on `127.0.0.1:3030`
❌ **Module is NOT published** - this is why the frontend can't connect

## Steps to Publish

### 1. Navigate to the Server Directory

```bash
cd ~/Projects/space-checkers/server
```

### 2. Publish the Module

Run this command:

```bash
spacetime publish -s local3030 checkers-game
```

**Expected output:**
```
Build finished successfully.
Uploading to local3030 => http://127.0.0.1:3030
Publishing module...
Database initialized with identity: c200b89d7ad1be5431eaf6efd82711f0b7fddf6d1caeedb14e159b12cbc2b0d0
Database address: <some-address>
Successfully published database checkers-game
```

### 3. Verify the Module is Published

```bash
spacetime list -s local3030
```

**Expected output:**
```
 ADDRESS  NAME            OWNER
 <addr>   checkers-game   c200b89d7ad1be5431eaf6efd82711f0b7fddf6d1caeedb14e159b12cbc2b0d0
```

### 4. Check the Database Structure

```bash
spacetime describe -s local3030 checkers-game
```

This should show all your tables (GameRoom, Game, CheckersPiece, etc.)

### 5. Test the Connection

After publishing, refresh your browser at:
- `http://starbase.stargazer-universe.ts.net/space-checkers/`

You should see in the browser console (F12):
```
🔌 SpacetimeDB WebSocket URL: wss://starbase.stargazer-universe.ts.net/space-checkers/ws
🔌 Connecting to SpacetimeDB...
✅ Connected to SpacetimeDB
📡 Subscription to all tables initiated
✅ Event handlers set up successfully
```

## Troubleshooting

### If publish fails with "database already exists"

Clear and republish:
```bash
spacetime publish -s local3030 -c checkers-game
# Type 'y' when prompted
```

### If you get permission errors

The data directory was already cleared, but if issues persist:
```bash
# Stop SpacetimeDB
pkill spacetimedb-standalone

# Clear data
rm -rf ~/.local/share/spacetime/data
mkdir -p ~/.local/share/spacetime/data

# Restart SpacetimeDB
spacetime start --listen-addr 127.0.0.1:3030 &

# Wait 5 seconds, then publish
sleep 5
spacetime publish -s local3030 checkers-game
```

### Check nginx is proxying WebSocket correctly

Test the WebSocket endpoint:
```bash
curl -I http://localhost/space-checkers/ws
```

Should return HTTP 404 or 400 (WebSocket endpoints don't respond to HTTP GET)

### Check browser console for errors

Open DevTools (F12) and check for:
- ❌ WebSocket connection refused
- ❌ CORS errors
- ❌ 502 Bad Gateway
- ❌ Mixed content blocking (http/https mismatch)

## Quick Test Script

Save this as `test-connection.sh`:

```bash
#!/bin/bash
echo "Testing SpacetimeDB connection..."

# Check if SpacetimeDB is running
if ! curl -s http://localhost:3030 > /dev/null 2>&1; then
    echo "❌ SpacetimeDB is not running on port 3030"
    exit 1
fi
echo "✅ SpacetimeDB is running"

# Check if module is published
if spacetime list -s local3030 2>&1 | grep -q "checkers-game"; then
    echo "✅ Module 'checkers-game' is published"
else
    echo "❌ Module 'checkers-game' is NOT published"
    echo "   Run: cd ~/Projects/space-checkers/server && spacetime publish -s local3030 checkers-game"
    exit 1
fi

# Check nginx
if curl -s http://localhost/space-checkers/ | grep -q "html"; then
    echo "✅ Nginx is serving frontend"
else
    echo "❌ Nginx is not serving frontend correctly"
    exit 1
fi

echo ""
echo "All checks passed! The system should be working."
echo "Visit: http://starbase.stargazer-universe.ts.net/space-checkers/"
```

Run it:
```bash
chmod +x test-connection.sh
./test-connection.sh
```
