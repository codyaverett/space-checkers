#!/bin/bash
set -e

echo "=== Deploying Nginx Configuration for Space Checkers ==="
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "This script needs sudo privileges. Rerun with sudo or run commands manually."
    echo ""
    echo "Manual commands:"
    echo "  sudo cp ~/Projects/space-checkers/nginx.conf /etc/nginx/sites-available/space-checkers"
    echo "  sudo nginx -t"
    echo "  sudo systemctl reload nginx"
    exit 1
fi

cd /home/caavere/Projects/space-checkers

echo "1. Backing up current config..."
cp /etc/nginx/sites-available/space-checkers /etc/nginx/sites-available/space-checkers.backup.$(date +%Y%m%d-%H%M%S)
echo "   ✅ Backup created"

echo ""
echo "2. Deploying new config..."
cp /home/caavere/Projects/space-checkers/nginx.conf /etc/nginx/sites-available/space-checkers
echo "   ✅ Config copied"

echo ""
echo "3. Testing nginx configuration..."
if nginx -t; then
    echo "   ✅ Nginx configuration is valid"
else
    echo "   ❌ Nginx configuration test failed!"
    echo "   Restoring backup..."
    cp /etc/nginx/sites-available/space-checkers.backup.* /etc/nginx/sites-available/space-checkers 2>/dev/null || true
    exit 1
fi

echo ""
echo "4. Reloading nginx..."
systemctl reload nginx
echo "   ✅ Nginx reloaded"

echo ""
echo "5. Verifying WebSocket endpoint..."
sleep 2
WS_TEST=$(curl -s -o /dev/null -w "%{http_code}" http://localhost/space-checkers/ws/v1/database/checkers-game/subscribe)
if [ "$WS_TEST" = "426" ] || [ "$WS_TEST" = "101" ]; then
    echo "   ✅ WebSocket proxy is working (HTTP $WS_TEST)"
else
    echo "   ⚠️  WebSocket returned HTTP $WS_TEST"
    if [ "$WS_TEST" = "404" ]; then
        echo "      Still getting 404. Check if module is published:"
        echo "      cd ~/Projects/space-checkers/server && spacetime publish -s local3030 checkers-game"
    fi
fi

echo ""
echo "=== Deployment Complete ==="
echo ""
echo "Test URLs:"
echo "  HTTP:  http://starbase.stargazer-universe.ts.net/space-checkers/"
echo "  HTTPS: https://starbase.stargazer-universe.ts.net/space-checkers/"
echo "  Local: http://localhost/space-checkers/"
echo "  LAN:   http://192.168.86.50/space-checkers/"
