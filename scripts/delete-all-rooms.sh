#!/bin/bash
# Delete ALL rooms from SpacetimeDB (admin operation)

set -e

MODULE_NAME="${MODULE_NAME:-checkers-game}"

echo "========================================"
echo "DELETE ALL ROOMS - ADMIN OPERATION"
echo "========================================"
echo ""
echo "⚠️  WARNING: This will delete ALL rooms and related data:"
echo "  - All game rooms"
echo "  - All room members"
echo "  - All active games"
echo "  - All checker pieces"
echo "  - All move history"
echo ""

# Show current room count
ROOM_COUNT=$(spacetime sql "$MODULE_NAME" "SELECT COUNT(*) FROM game_room" 2>/dev/null | grep -oE '[0-9]+' | head -1 || echo "0")

echo "Current number of rooms: $ROOM_COUNT"
echo ""

if [ "$ROOM_COUNT" == "0" ]; then
    echo "No rooms to delete."
    exit 0
fi

# Confirm deletion
read -p "Are you ABSOLUTELY sure you want to delete ALL $ROOM_COUNT room(s)? (type 'DELETE ALL' to confirm): " CONFIRMATION
echo ""

if [ "$CONFIRMATION" != "DELETE ALL" ]; then
    echo "Deletion cancelled (confirmation did not match)"
    exit 0
fi

echo "Proceeding with deletion..."
echo ""

# Delete in correct order to respect foreign key constraints

echo "1. Deleting move history..."
spacetime sql "$MODULE_NAME" "DELETE FROM move_history" 2>/dev/null || echo "  (no move history to delete)"

echo "2. Deleting checker pieces..."
spacetime sql "$MODULE_NAME" "DELETE FROM checkers_piece" 2>/dev/null || echo "  (no pieces to delete)"

echo "3. Deleting active games..."
spacetime sql "$MODULE_NAME" "DELETE FROM game" 2>/dev/null || echo "  (no games to delete)"

echo "4. Deleting room members..."
spacetime sql "$MODULE_NAME" "DELETE FROM room_member" 2>/dev/null || echo "  (no members to delete)"

echo "5. Deleting game rooms..."
spacetime sql "$MODULE_NAME" "DELETE FROM game_room" 2>/dev/null || echo "  (no rooms to delete)"

echo ""
echo "========================================"
echo "✓ All rooms and related data deleted!"
echo "========================================"
echo ""

# Verify deletion
NEW_COUNT=$(spacetime sql "$MODULE_NAME" "SELECT COUNT(*) FROM game_room" 2>/dev/null | grep -oE '[0-9]+' | head -1 || echo "0")
echo "Remaining rooms: $NEW_COUNT"
echo ""

if [ "$NEW_COUNT" != "0" ]; then
    echo "⚠️  Warning: Some rooms may still exist. Manual cleanup may be required."
    exit 1
fi

echo "To verify, run:"
echo "  ./query-rooms.sh"
