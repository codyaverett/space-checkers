#!/bin/bash
# Create a new room in SpacetimeDB

set -e

MODULE_NAME="${MODULE_NAME:-checkers-game}"

# Parse command line arguments
ROOM_NAME=""
PASSWORD=""
FORCED_JUMPS="true"
MULTI_JUMP="true"

usage() {
    echo "Usage: $0 -n <room_name> -p <password> [-f true|false] [-m true|false]"
    echo ""
    echo "Options:"
    echo "  -n    Room name (required, 1-100 characters)"
    echo "  -p    Password (required, minimum 3 characters)"
    echo "  -f    Forced jumps rule (optional, default: true)"
    echo "  -m    Multi-jump rule (optional, default: true)"
    echo ""
    echo "Examples:"
    echo "  $0 -n \"My Game Room\" -p \"secret123\""
    echo "  $0 -n \"Casual Game\" -p \"pass\" -f false -m true"
    exit 1
}

# Parse options
while getopts "n:p:f:m:h" opt; do
    case $opt in
        n) ROOM_NAME="$OPTARG" ;;
        p) PASSWORD="$OPTARG" ;;
        f) FORCED_JUMPS="$OPTARG" ;;
        m) MULTI_JUMP="$OPTARG" ;;
        h) usage ;;
        *) usage ;;
    esac
done

# Validate required arguments
if [ -z "$ROOM_NAME" ]; then
    echo "Error: Room name is required"
    usage
fi

if [ -z "$PASSWORD" ]; then
    echo "Error: Password is required"
    usage
fi

# Validate password length
if [ ${#PASSWORD} -lt 3 ]; then
    echo "Error: Password must be at least 3 characters"
    exit 1
fi

# Validate room name length
if [ ${#ROOM_NAME} -gt 100 ]; then
    echo "Error: Room name must be 100 characters or less"
    exit 1
fi

echo "========================================"
echo "Creating new room in: $MODULE_NAME"
echo "========================================"
echo "Room Name: $ROOM_NAME"
echo "Password: ${PASSWORD:0:1}***"
echo "Forced Jumps: $FORCED_JUMPS"
echo "Multi-Jump: $MULTI_JUMP"
echo ""

# Call the CreateRoom reducer
spacetime call "$MODULE_NAME" CreateRoom "$ROOM_NAME" "$PASSWORD" "$FORCED_JUMPS" "$MULTI_JUMP"

if [ $? -eq 0 ]; then
    echo ""
    echo "✓ Room created successfully!"
    echo ""
    echo "To view the new room, run:"
    echo "  ./query-rooms.sh"
else
    echo ""
    echo "✗ Failed to create room"
    exit 1
fi
