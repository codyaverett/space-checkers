#!/bin/bash
echo "=== SpacetimeDB WebSocket Debug Script ==="
echo ""

echo "1. Testing SpacetimeDB directly on localhost:3030..."
STDB_TEST=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3030/v1/database/checkers-game/subscribe)
if [ "$STDB_TEST" = "426" ]; then
    echo "   ✅ SpacetimeDB is running and responding (HTTP 426 - requires WebSocket)"
else
    echo "   ❌ SpacetimeDB returned HTTP $STDB_TEST (expected 426)"
fi

echo ""
echo "2. Testing nginx WebSocket proxy at /space-checkers/ws..."
WS_TEST=$(curl -s -o /dev/null -w "%{http_code}" http://localhost/space-checkers/ws/v1/database/checkers-game/subscribe)
echo "   HTTP Status: $WS_TEST"
if [ "$WS_TEST" = "426" ] || [ "$WS_TEST" = "101" ]; then
    echo "   ✅ Nginx is proxying to SpacetimeDB"
elif [ "$WS_TEST" = "404" ]; then
    echo "   ❌ Nginx returned 404 - WebSocket location not matching"
    echo "      The /space-checkers/ws location might not be configured"
else
    echo "   ⚠️  Unexpected response: $WS_TEST"
fi

echo ""
echo "3. Testing HTTPS access via Tailscale..."
HTTPS_TEST=$(curl -s -o /dev/null -w "%{http_code}" https://starbase.stargazer-universe.ts.net/space-checkers/)
if [ "$HTTPS_TEST" = "200" ]; then
    echo "   ✅ HTTPS frontend is accessible (HTTP $HTTPS_TEST)"
else
    echo "   ❌ HTTPS returned HTTP $HTTPS_TEST"
fi

echo ""
echo "4. Checking if WebSocket path exists in nginx config..."
if grep -q "location /space-checkers/ws" /etc/nginx/sites-enabled/space-checkers 2>/dev/null; then
    echo "   ✅ WebSocket location found in nginx config"
else
    echo "   ❌ WebSocket location NOT found in nginx config"
    echo "      Run: sudo cp ~/Projects/space-checkers/nginx.conf /etc/nginx/sites-available/space-checkers"
fi

echo ""
echo "5. Checking nginx WebSocket headers configuration..."
if grep -q "proxy_set_header Upgrade" /etc/nginx/sites-enabled/space-checkers 2>/dev/null; then
    echo "   ✅ WebSocket upgrade headers configured"
else
    echo "   ❌ WebSocket upgrade headers NOT configured"
fi

echo ""
echo "6. Testing WebSocket upgrade headers..."
WS_UPGRADE=$(curl -s -i -N \
  -H "Connection: Upgrade" \
  -H "Upgrade: websocket" \
  -H "Sec-WebSocket-Version: 13" \
  -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
  http://localhost/space-checkers/ws/v1/database/checkers-game/subscribe 2>&1 | head -1)
echo "   Response: $WS_UPGRADE"
if echo "$WS_UPGRADE" | grep -q "426\|101"; then
    echo "   ✅ WebSocket upgrade is being proxied"
elif echo "$WS_UPGRADE" | grep -q "404"; then
    echo "   ❌ Still getting 404 - nginx location not matching"
else
    echo "   ⚠️  Unexpected response"
fi

echo ""
echo "7. Checking if module is published..."
if spacetime list -s local3030 2>&1 | grep -q "checkers-game"; then
    echo "   ✅ Module 'checkers-game' is published"
else
    echo "   ❌ Module NOT published"
    echo "      Run: cd ~/Projects/space-checkers/server && spacetime publish -s local3030 checkers-game"
fi

echo ""
echo "=== Summary ==="
echo "If all checks pass but WebSocket still fails, the issue might be:"
echo "  1. Tailscale not forwarding WebSocket upgrades correctly"
echo "  2. Need to reload nginx: sudo systemctl reload nginx"
echo "  3. Browser caching - try hard refresh (Ctrl+Shift+R)"
echo ""
echo "Next steps:"
echo "  - Check browser DevTools Console for exact error"
echo "  - Check browser DevTools Network tab for WebSocket connection details"
echo "  - Try accessing via HTTP instead: http://starbase.stargazer-universe.ts.net/space-checkers/"
