#!/bin/bash
echo "=== Fixing WebSocket Connection ==="
echo ""

echo "1. Checking if module is published..."
if spacetime list -s local3030 2>&1 | grep -q "checkers-game"; then
    echo "   ✅ Module published"
else
    echo "   ❌ Module NOT published - publishing now..."
    cd ~/Projects/space-checkers/server
    spacetime publish -s local3030 checkers-game
    if [ $? -eq 0 ]; then
        echo "   ✅ Module published successfully"
    else
        echo "   ❌ Failed to publish module"
        exit 1
    fi
fi

echo ""
echo "2. Testing nginx configuration..."
sudo nginx -t
if [ $? -ne 0 ]; then
    echo "   ❌ Nginx config test failed!"
    exit 1
fi
echo "   ✅ Nginx config is valid"

echo ""
echo "3. Reloading nginx..."
sudo systemctl reload nginx
echo "   ✅ Nginx reloaded"

echo ""
echo "4. Waiting for nginx to settle..."
sleep 3

echo ""
echo "5. Testing WebSocket proxy..."
WS_TEST=$(curl -s -o /dev/null -w "%{http_code}" http://localhost/space-checkers/ws/v1/database/checkers-game/subscribe)
if [ "$WS_TEST" = "426" ]; then
    echo "   ✅ WebSocket proxy working! (HTTP 426 - WebSocket required)"
elif [ "$WS_TEST" = "404" ]; then
    echo "   ❌ Still getting 404 - config may not be loaded"
    echo "      Try: sudo systemctl restart nginx"
else
    echo "   ⚠️  Unexpected HTTP status: $WS_TEST"
fi

echo ""
echo "6. Testing direct SpacetimeDB access..."
STDB_TEST=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3030/v1/database/checkers-game/subscribe)
if [ "$STDB_TEST" = "426" ]; then
    echo "   ✅ SpacetimeDB responding correctly"
else
    echo "   ❌ SpacetimeDB returned HTTP $STDB_TEST"
fi

echo ""
echo "=== Fix Complete ==="
echo ""
echo "Now try accessing the app:"
echo "  HTTP:  http://starbase.stargazer-universe.ts.net/space-checkers/"
echo "  HTTPS: https://starbase.stargazer-universe.ts.net/space-checkers/"
echo ""
echo "Expected in browser console:"
echo "  🔌 SpacetimeDB WebSocket URL: ws://... or wss://..."
echo "  ✅ Connected to SpacetimeDB"
echo ""
echo "If still failing, try hard refresh (Ctrl+Shift+R)"
