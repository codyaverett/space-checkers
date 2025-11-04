#!/bin/bash
# Query and display all rooms from SpacetimeDB

set -e

MODULE_NAME="${MODULE_NAME:-checkers-game}"

echo "========================================"
echo "Querying all rooms from: $MODULE_NAME"
echo "========================================"
echo ""

# Query all rooms with formatted output
spacetime sql "$MODULE_NAME" "
SELECT
    RoomId,
    RoomName,
    Status,
    Creator,
    ForcedJumps,
    MultiJump,
    CreatedAt,
    LastActivityAt
FROM game_room
ORDER BY CreatedAt DESC
"

echo ""
echo "========================================"
echo "Room Members Summary"
echo "========================================"
echo ""

# Query room member counts
spacetime sql "$MODULE_NAME" "
SELECT
    rm.RoomId,
    gr.RoomName,
    COUNT(CASE WHEN rm.Role = 'Player' THEN 1 END) as Players,
    COUNT(CASE WHEN rm.Role = 'Spectator' THEN 1 END) as Spectators,
    COUNT(*) as Total
FROM room_member rm
JOIN game_room gr ON rm.RoomId = gr.RoomId
GROUP BY rm.RoomId, gr.RoomName
ORDER BY rm.RoomId
"

echo ""
echo "========================================"
echo "Total Rooms:"
spacetime sql "$MODULE_NAME" "SELECT COUNT(*) as TotalRooms FROM game_room"
echo "========================================"
