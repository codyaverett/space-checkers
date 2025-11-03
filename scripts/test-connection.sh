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
