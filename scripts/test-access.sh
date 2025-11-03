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
echo ""
echo "Access URLs:"
echo "  • Localhost:  http://localhost/space-checkers/"
echo "  • LAN:        http://$IP/space-checkers/"
echo "  • Tailscale:  http://starbase.stargazer-universe.ts.net/space-checkers/"
