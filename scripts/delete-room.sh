#!/bin/bash
# Delete a specific room from SpacetimeDB

set -e

MODULE_NAME="${MODULE_NAME:-checkers-game}"

# Parse command line arguments
ROOM_ID=""

usage() {
    echo "Usage: $0 -r <room_id>"
    echo ""
    echo "Options:"
    echo "  -r    Room ID to delete (required)"
    echo ""
    echo "Examples:"
    echo "  $0 -r 1"
    echo "  $0 -r 42"
    echo ""
    echo "To see available rooms, run:"
    echo "  ./query-rooms.sh"
    exit 1
}

# Parse options
while getopts "r:h" opt; do
    case $opt in
        r) ROOM_ID="$OPTARG" ;;
        h) usage ;;
        *) usage ;;
    esac
done

# Validate required arguments
if [ -z "$ROOM_ID" ]; then
    echo "Error: Room ID is required"
    usage
fi

# Validate room ID is a number
if ! [[ "$ROOM_ID" =~ ^[0-9]+$ ]]; then
    echo "Error: Room ID must be a number"
    exit 1
fi

echo "========================================"
echo "Checking room: $ROOM_ID"
echo "========================================"

# Check if room exists and get info
ROOM_INFO=$(spacetime sql "$MODULE_NAME" "SELECT RoomId, RoomName, Status, Creator FROM game_room WHERE RoomId = $ROOM_ID" 2>/dev/null || echo "")

if [ -z "$ROOM_INFO" ] || [ "$ROOM_INFO" == "No rows returned" ]; then
    echo "Error: Room with ID $ROOM_ID not found"
    echo ""
    echo "To see available rooms, run:"
    echo "  ./query-rooms.sh"
    exit 1
fi

echo "$ROOM_INFO"
echo ""

# Confirm deletion
read -p "Are you sure you want to delete this room? (y/N): " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Deletion cancelled"
    exit 0
fi

echo ""
echo "Deleting room $ROOM_ID from: $MODULE_NAME"
echo ""

# Call the DeleteRoom reducer
# Note: This will only work if called by the room creator
spacetime call "$MODULE_NAME" DeleteRoom "$ROOM_ID"

if [ $? -eq 0 ]; then
    echo ""
    echo "✓ Room deleted successfully!"
    echo ""
    echo "To verify deletion, run:"
    echo "  ./query-rooms.sh"
else
    echo ""
    echo "✗ Failed to delete room"
    echo ""
    echo "Note: Only the room creator can delete a room."
    echo "If you're not the creator, you'll need to use delete-all-rooms.sh"
    echo "which directly manipulates the database."
    exit 1
fi
