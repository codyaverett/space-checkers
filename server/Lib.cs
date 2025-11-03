using SpacetimeDB;
using System;
using System.Linq;

namespace CheckersGame;

[SpacetimeDB.Type]
public enum PlayerRole
{
    Player,
    Spectator
}

[SpacetimeDB.Type]
public enum GameStatus
{
    Waiting,
    InProgress,
    Finished
}

[SpacetimeDB.Type]
public enum PieceType
{
    Normal,
    King
}

[SpacetimeDB.Type]
public enum PieceColor
{
    Red,
    Black
}

[SpacetimeDB.Type]
public enum NotificationType
{
    GameStarted,
    YourTurn,
    PlayerJoined,
    GameFinished,
    OpponentLeft
}

// User table - tracks connected users
[SpacetimeDB.Table(Name = "user", Public = true)]
public partial struct User
{
    [SpacetimeDB.PrimaryKey]
    public Identity Identity;
    public string? Name;
    public bool Online;
}

// GameRoom table - password-protected rooms with settings
[SpacetimeDB.Table(Name = "game_room", Public = true)]
public partial struct GameRoom
{
    [SpacetimeDB.AutoInc]
    [SpacetimeDB.PrimaryKey]
    public uint RoomId;
    public string RoomName;
    public string PasswordHash;
    public Identity Creator;
    public bool ForcedJumps;
    public bool MultiJump;
    public GameStatus Status;
    public SpacetimeDB.Timestamp CreatedAt;
    public SpacetimeDB.Timestamp LastActivityAt;
}

// RoomMember table - associates users with rooms and assigns roles
[SpacetimeDB.Table(Name = "room_member", Public = true)]
public partial struct RoomMember
{
    [SpacetimeDB.AutoInc]
    [SpacetimeDB.PrimaryKey]
    public uint MemberId;
    public uint RoomId;
    public Identity PlayerIdentity;
    public PlayerRole Role;
    public int? PlayerSlot; // 0 or 1 for players, null for spectators
    public PieceColor? Color; // Red or Black for players, null for spectators
}

// Game table - active game state
[SpacetimeDB.Table(Name = "game", Public = true)]
public partial struct Game
{
    [SpacetimeDB.PrimaryKey]
    public uint GameId; // Same as RoomId
    public Identity Player1;
    public Identity Player2;
    public Identity CurrentTurn;
    public string? Winner;
    public bool ForcedJumps;
    public bool MultiJump;
}

// CheckersPiece table - individual pieces on the board
[SpacetimeDB.Table(Name = "checkers_piece", Public = true)]
public partial struct CheckersPiece
{
    [SpacetimeDB.AutoInc]
    [SpacetimeDB.PrimaryKey]
    public uint PieceId;
    public uint GameId;
    public Identity Owner;
    public int Row;
    public int Col;
    public PieceColor Color;
    public PieceType Type;
    public bool IsActive;
}

// MoveHistory table - audit log of all moves
[SpacetimeDB.Table(Name = "move_history", Public = true)]
public partial struct MoveHistory
{
    [SpacetimeDB.AutoInc]
    [SpacetimeDB.PrimaryKey]
    public uint MoveId;
    public uint GameId;
    public Identity Player;
    public int FromRow;
    public int FromCol;
    public int ToRow;
    public int ToCol;
    public bool WasCapture;
    public SpacetimeDB.Timestamp Timestamp;
}

// Notification table - user notifications for game events
[SpacetimeDB.Table(Name = "notification", Public = true)]
public partial struct Notification
{
    [SpacetimeDB.AutoInc]
    [SpacetimeDB.PrimaryKey]
    public uint NotificationId;
    public Identity UserId;
    public NotificationType Type;
    public string Message;
    public uint? RoomId; // Optional room reference
    public bool IsRead;
    public SpacetimeDB.Timestamp CreatedAt;
}

// Player statistics table - tracks player performance
[SpacetimeDB.Table(Name = "player_stats", Public = true)]
public partial struct PlayerStats
{
    [SpacetimeDB.PrimaryKey]
    public Identity PlayerId;
    public uint TotalGames;
    public uint Wins;
    public uint Losses;
    public uint Draws;
    public uint TotalMoves;
    public uint TotalCaptures;
    public SpacetimeDB.Timestamp LastPlayed;
    public SpacetimeDB.Timestamp CreatedAt;
}

public static partial class Module
{
    // Simple password hashing (for production, use proper bcrypt/argon2)
    private static string HashPassword(string password)
    {
        return password.GetHashCode().ToString();
    }

    private static bool VerifyPassword(string password, string hash)
    {
        return HashPassword(password) == hash;
    }

    // Helper: Create notification for a user
    private static void CreateNotification(ReducerContext ctx, Identity userId, NotificationType type, string message, uint? roomId = null)
    {
        ctx.Db.notification.Insert(new Notification
        {
            UserId = userId,
            Type = type,
            Message = message,
            RoomId = roomId,
            IsRead = false,
            CreatedAt = ctx.Timestamp
        });
    }

    // Helper: Initialize player stats if they don't exist
    private static void EnsurePlayerStats(ReducerContext ctx, Identity playerId)
    {
        var stats = ctx.Db.player_stats.PlayerId.Find(playerId);
        if (!stats.HasValue)
        {
            ctx.Db.player_stats.Insert(new PlayerStats
            {
                PlayerId = playerId,
                TotalGames = 0,
                Wins = 0,
                Losses = 0,
                Draws = 0,
                TotalMoves = 0,
                TotalCaptures = 0,
                LastPlayed = ctx.Timestamp,
                CreatedAt = ctx.Timestamp
            });
        }
    }

    // Helper: Update player stats after a game
    private static void UpdatePlayerStats(ReducerContext ctx, Identity playerId, bool won, bool draw, uint movesCount, uint capturesCount)
    {
        EnsurePlayerStats(ctx, playerId);

        var stats = ctx.Db.player_stats.PlayerId.Find(playerId);
        if (stats.HasValue)
        {
            var updated = stats.Value;
            updated.TotalGames += 1;
            if (won) updated.Wins += 1;
            else if (draw) updated.Draws += 1;
            else updated.Losses += 1;
            updated.TotalMoves += movesCount;
            updated.TotalCaptures += capturesCount;
            updated.LastPlayed = ctx.Timestamp;

            ctx.Db.player_stats.PlayerId.Update(updated);
        }
    }

    // Lifecycle: Client connected
    [Reducer(ReducerKind.ClientConnected)]
    public static void ClientConnected(ReducerContext ctx)
    {
        var user = ctx.Db.user.Identity.Find(ctx.Sender);
        if (user.HasValue)
        {
            var updatedUser = user.Value;
            updatedUser.Online = true;
            ctx.Db.user.Identity.Update(updatedUser);
        }
        else
        {
            ctx.Db.user.Insert(new User
            {
                Identity = ctx.Sender,
                Name = null,
                Online = true
            });
        }

        Log.Info($"Client connected: {ctx.Sender}");
    }

    // Lifecycle: Client disconnected
    [Reducer(ReducerKind.ClientDisconnected)]
    public static void ClientDisconnected(ReducerContext ctx)
    {
        var user = ctx.Db.user.Identity.Find(ctx.Sender);
        if (user.HasValue)
        {
            var updatedUser = user.Value;
            updatedUser.Online = false;
            ctx.Db.user.Identity.Update(updatedUser);
        }

        // Remove from any rooms they were in
        var memberships = ctx.Db.room_member.Iter().Where(m => m.PlayerIdentity == ctx.Sender).ToList();
        foreach (var member in memberships)
        {
            ctx.Db.room_member.MemberId.Delete(member.MemberId);

            // If they were a player, end the game
            if (member.Role == PlayerRole.Player)
            {
                var room = ctx.Db.game_room.RoomId.Find(member.RoomId);
                if (room.HasValue)
                {
                    var updatedRoom = room.Value;
                    updatedRoom.Status = GameStatus.Finished;
                    ctx.Db.game_room.RoomId.Update(updatedRoom);
                }
            }
        }

        Log.Info($"Client disconnected: {ctx.Sender}");
    }

    // Set user name
    [Reducer]
    public static void SetName(ReducerContext ctx, string name)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Length > 50)
        {
            throw new Exception("Invalid name: must be 1-50 characters");
        }

        var user = ctx.Db.user.Identity.Find(ctx.Sender);
        if (user.HasValue)
        {
            var updatedUser = user.Value;
            updatedUser.Name = name;
            ctx.Db.user.Identity.Update(updatedUser);
        }
    }

    // Create a new password-protected game room
    [Reducer]
    public static void CreateRoom(ReducerContext ctx, string roomName, string password, bool forcedJumps, bool multiJump)
    {
        if (string.IsNullOrWhiteSpace(roomName) || roomName.Length > 100)
        {
            throw new Exception("Invalid room name: must be 1-100 characters");
        }

        if (string.IsNullOrWhiteSpace(password) || password.Length < 3)
        {
            throw new Exception("Invalid password: must be at least 3 characters");
        }

        var room = new GameRoom
        {
            RoomName = roomName,
            PasswordHash = HashPassword(password),
            Creator = ctx.Sender,
            ForcedJumps = forcedJumps,
            MultiJump = multiJump,
            Status = GameStatus.Waiting,
            CreatedAt = ctx.Timestamp,
            LastActivityAt = ctx.Timestamp
        };

        ctx.Db.game_room.Insert(room);

        Log.Info($"Room created: {roomName} by {ctx.Sender}");
    }

    // Join a room with password (as player or spectator)
    [Reducer]
    public static void JoinRoom(ReducerContext ctx, uint roomId, string password)
    {
        Log.Info($"JoinRoom called: roomId={roomId}, user={ctx.Sender}");

        var room = ctx.Db.game_room.RoomId.Find(roomId);
        if (!room.HasValue)
        {
            Log.Error("Room not found");
            throw new Exception("Room not found");
        }

        // Verify password
        var passwordHash = HashPassword(password);
        var storedHash = room.Value.PasswordHash;
        Log.Info($"Password verification: provided hash={passwordHash}, stored hash={storedHash}");

        if (!VerifyPassword(password, room.Value.PasswordHash))
        {
            Log.Error($"Invalid password for room {roomId}");
            throw new Exception("Invalid password");
        }

        // Check if already in this room
        var existing = ctx.Db.room_member.Iter()
            .FirstOrDefault(m => m.RoomId == roomId && m.PlayerIdentity == ctx.Sender);

        // Since RoomMember is a struct, check if MemberId is non-zero (it's AutoInc, so 0 means not found)
        if (existing.MemberId != 0)
        {
            Log.Info($"User already in room {roomId} with memberId {existing.MemberId}");
            throw new Exception("Already in this room");
        }

        Log.Info($"User not in room {roomId}, proceeding with join");

        // Count existing players
        var players = ctx.Db.room_member.Iter()
            .Where(m => m.RoomId == roomId && m.Role == PlayerRole.Player)
            .ToList();

        Log.Info($"Room {roomId} has {players.Count} players before join");

        PlayerRole role;
        int? playerSlot = null;
        PieceColor? color = null;

        // Assign role based on available slots
        if (players.Count < 2)
        {
            role = PlayerRole.Player;
            playerSlot = players.Count; // 0 or 1
            color = playerSlot == 0 ? PieceColor.Red : PieceColor.Black;
            Log.Info($"Assigning {ctx.Sender} to player slot {playerSlot} with color {color}");
        }
        else
        {
            role = PlayerRole.Spectator;
            Log.Info($"Room full, {ctx.Sender} joining as spectator");
        }

        ctx.Db.room_member.Insert(new RoomMember
        {
            RoomId = roomId,
            PlayerIdentity = ctx.Sender,
            Role = role,
            PlayerSlot = playerSlot,
            Color = color
        });

        // Update room activity timestamp
        var updatedRoom = room.Value;
        updatedRoom.LastActivityAt = ctx.Timestamp;
        ctx.Db.game_room.RoomId.Update(updatedRoom);

        // Notify room creator when someone joins
        if (role == PlayerRole.Player)
        {
            CreateNotification(ctx, room.Value.Creator, NotificationType.PlayerJoined, $"A player joined {room.Value.RoomName}!", roomId);
        }

        // If we now have 2 players, start the game
        if (role == PlayerRole.Player && players.Count == 1)
        {
            Log.Info($"Starting game for room {roomId} - second player joined");
            StartGameInternal(ctx, roomId);
        }
        else
        {
            Log.Info($"Not starting game: role={role}, existing players={players.Count}");
        }

        Log.Info($"User {ctx.Sender} joined room {roomId} as {role}");
    }

    // Join a room as a spectator (watch only)
    [Reducer]
    public static void JoinAsSpectator(ReducerContext ctx, uint roomId, string password)
    {
        Log.Info($"JoinAsSpectator called: roomId={roomId}, user={ctx.Sender}");

        var room = ctx.Db.game_room.RoomId.Find(roomId);
        if (!room.HasValue)
        {
            Log.Error("Room not found");
            throw new Exception("Room not found");
        }

        // Verify password
        if (!VerifyPassword(password, room.Value.PasswordHash))
        {
            Log.Error($"Invalid password for room {roomId}");
            throw new Exception("Invalid password");
        }

        // Check if already in this room
        var existing = ctx.Db.room_member.Iter()
            .FirstOrDefault(m => m.RoomId == roomId && m.PlayerIdentity == ctx.Sender);

        if (existing.MemberId != 0)
        {
            Log.Info($"User already in room {roomId} with memberId {existing.MemberId}");
            throw new Exception("Already in this room");
        }

        // Always join as spectator
        ctx.Db.room_member.Insert(new RoomMember
        {
            RoomId = roomId,
            PlayerIdentity = ctx.Sender,
            Role = PlayerRole.Spectator,
            PlayerSlot = null,
            Color = null
        });

        // Update room activity timestamp
        var updatedRoom = room.Value;
        updatedRoom.LastActivityAt = ctx.Timestamp;
        ctx.Db.game_room.RoomId.Update(updatedRoom);

        Log.Info($"User {ctx.Sender} joined room {roomId} as spectator");
    }

    // Leave a room
    [Reducer]
    public static void LeaveRoom(ReducerContext ctx, uint roomId)
    {
        var member = ctx.Db.room_member.Iter()
            .FirstOrDefault(m => m.RoomId == roomId && m.PlayerIdentity == ctx.Sender);

        if (member.MemberId == 0)
        {
            throw new Exception("Not in this room");
        }

        ctx.Db.room_member.MemberId.Delete(member.MemberId);

        // If a player left, end the game
        if (member.Role == PlayerRole.Player)
        {
            var room = ctx.Db.game_room.RoomId.Find(roomId);
            if (room.HasValue && room.Value.Status == GameStatus.InProgress)
            {
                var updatedRoom = room.Value;
                updatedRoom.Status = GameStatus.Finished;
                ctx.Db.game_room.RoomId.Update(updatedRoom);

                var game = ctx.Db.game.GameId.Find(roomId);
                if (game.HasValue)
                {
                    var updatedGame = game.Value;
                    // Other player wins by forfeit
                    var winner = (updatedGame.Player1 == ctx.Sender)
                        ? updatedGame.Player2
                        : updatedGame.Player1;
                    var loser = ctx.Sender;

                    updatedGame.Winner = winner.ToString();
                    ctx.Db.game.GameId.Update(updatedGame);

                    // Update player stats for both players
                    var moves = ctx.Db.move_history.Iter()
                        .Where(m => m.GameId == roomId)
                        .ToList();

                    var winnerMoves = (uint)moves.Count(m => m.Player == winner);
                    var loserMoves = (uint)moves.Count(m => m.Player == loser);
                    var winnerCaptures = (uint)moves.Count(m => m.Player == winner && m.WasCapture);
                    var loserCaptures = (uint)moves.Count(m => m.Player == loser && m.WasCapture);

                    UpdatePlayerStats(ctx, winner, won: true, draw: false, winnerMoves, winnerCaptures);
                    UpdatePlayerStats(ctx, loser, won: false, draw: false, loserMoves, loserCaptures);
                }
            }
        }

        Log.Info($"User {ctx.Sender} left room {roomId}");
    }

    // Delete a room (only the creator can delete)
    [Reducer]
    public static void DeleteRoom(ReducerContext ctx, uint roomId)
    {
        var room = ctx.Db.game_room.RoomId.Find(roomId);
        if (!room.HasValue)
        {
            throw new Exception("Room not found");
        }

        // Verify caller is the room creator
        if (room.Value.Creator != ctx.Sender)
        {
            throw new Exception("Only the room creator can delete this room");
        }

        // Delete all associated data (cascade delete)

        // 1. Delete room members
        var members = ctx.Db.room_member.Iter()
            .Where(m => m.RoomId == roomId)
            .ToList();
        foreach (var member in members)
        {
            ctx.Db.room_member.MemberId.Delete(member.MemberId);
        }

        // 2. Delete move history
        var moves = ctx.Db.move_history.Iter()
            .Where(m => m.GameId == roomId)
            .ToList();
        foreach (var move in moves)
        {
            ctx.Db.move_history.MoveId.Delete(move.MoveId);
        }

        // 3. Delete checkers pieces
        var pieces = ctx.Db.checkers_piece.Iter()
            .Where(p => p.GameId == roomId)
            .ToList();
        foreach (var piece in pieces)
        {
            ctx.Db.checkers_piece.PieceId.Delete(piece.PieceId);
        }

        // 4. Delete game record (if exists)
        var game = ctx.Db.game.GameId.Find(roomId);
        if (game.HasValue)
        {
            ctx.Db.game.GameId.Delete(roomId);
        }

        // 5. Finally, delete the room itself
        ctx.Db.game_room.RoomId.Delete(roomId);

        Log.Info($"Room {roomId} deleted by creator {ctx.Sender}");
    }

    // Cleanup old rooms (called periodically by clients)
    // Deletes: Waiting rooms > 30 min old, Finished rooms > 2 hours old
    [Reducer]
    public static void CleanupOldRooms(ReducerContext ctx)
    {
        const long WAITING_TIMEOUT_MICROS = 30L * 60 * 1000 * 1000; // 30 minutes in microseconds
        const long FINISHED_TIMEOUT_MICROS = 2L * 60 * 60 * 1000 * 1000; // 2 hours in microseconds

        var currentTime = ctx.Timestamp;
        var roomsToDelete = new System.Collections.Generic.List<uint>();

        foreach (var room in ctx.Db.game_room.Iter())
        {
            var age = currentTime.MicrosecondsSinceUnixEpoch - room.LastActivityAt.MicrosecondsSinceUnixEpoch;
            bool shouldDelete = false;

            if (room.Status == GameStatus.Waiting && age > WAITING_TIMEOUT_MICROS)
            {
                shouldDelete = true;
                Log.Info($"Marking waiting room {room.RoomId} for deletion (age: {age / 1000000} seconds)");
            }
            else if (room.Status == GameStatus.Finished && age > FINISHED_TIMEOUT_MICROS)
            {
                shouldDelete = true;
                Log.Info($"Marking finished room {room.RoomId} for deletion (age: {age / 1000000} seconds)");
            }

            if (shouldDelete)
            {
                roomsToDelete.Add(room.RoomId);
            }
        }

        // Delete old rooms
        foreach (var roomId in roomsToDelete)
        {
            // Delete room members
            var members = ctx.Db.room_member.Iter()
                .Where(m => m.RoomId == roomId)
                .ToList();
            foreach (var member in members)
            {
                ctx.Db.room_member.MemberId.Delete(member.MemberId);
            }

            // Delete move history
            var moves = ctx.Db.move_history.Iter()
                .Where(m => m.GameId == roomId)
                .ToList();
            foreach (var move in moves)
            {
                ctx.Db.move_history.MoveId.Delete(move.MoveId);
            }

            // Delete checkers pieces
            var pieces = ctx.Db.checkers_piece.Iter()
                .Where(p => p.GameId == roomId)
                .ToList();
            foreach (var piece in pieces)
            {
                ctx.Db.checkers_piece.PieceId.Delete(piece.PieceId);
            }

            // Delete game record (if exists)
            var game = ctx.Db.game.GameId.Find(roomId);
            if (game.HasValue)
            {
                ctx.Db.game.GameId.Delete(roomId);
            }

            // Delete the room itself
            ctx.Db.game_room.RoomId.Delete(roomId);
        }

        if (roomsToDelete.Count > 0)
        {
            Log.Info($"Cleaned up {roomsToDelete.Count} old rooms");
        }
    }

    // Mark a notification as read
    [Reducer]
    public static void MarkNotificationAsRead(ReducerContext ctx, uint notificationId)
    {
        var notification = ctx.Db.notification.NotificationId.Find(notificationId);
        if (!notification.HasValue)
        {
            throw new Exception("Notification not found");
        }

        // Verify the notification belongs to the caller
        if (notification.Value.UserId != ctx.Sender)
        {
            throw new Exception("You can only mark your own notifications as read");
        }

        // Update the notification
        var updated = notification.Value;
        updated.IsRead = true;
        ctx.Db.notification.NotificationId.Update(updated);
    }

    // Delete a notification
    [Reducer]
    public static void DeleteNotification(ReducerContext ctx, uint notificationId)
    {
        var notification = ctx.Db.notification.NotificationId.Find(notificationId);
        if (!notification.HasValue)
        {
            throw new Exception("Notification not found");
        }

        // Verify the notification belongs to the caller
        if (notification.Value.UserId != ctx.Sender)
        {
            throw new Exception("You can only delete your own notifications");
        }

        ctx.Db.notification.NotificationId.Delete(notificationId);
    }

    // Internal function to start a game when 2 players are ready
    private static void StartGameInternal(ReducerContext ctx, uint roomId)
    {
        var room = ctx.Db.game_room.RoomId.Find(roomId);
        if (!room.HasValue) return;

        var players = ctx.Db.room_member.Iter()
            .Where(m => m.RoomId == roomId && m.Role == PlayerRole.Player)
            .OrderBy(m => m.PlayerSlot)
            .ToList();

        if (players.Count != 2) return;

        var player1 = players[0].PlayerIdentity;
        var player2 = players[1].PlayerIdentity;

        // Create game
        var game = new Game
        {
            GameId = roomId,
            Player1 = player1,
            Player2 = player2,
            CurrentTurn = player1, // Red (player 0) goes first
            Winner = null,
            ForcedJumps = room.Value.ForcedJumps,
            MultiJump = room.Value.MultiJump
        };
        ctx.Db.game.Insert(game);

        // Initialize board with pieces
        InitializeBoard(ctx, roomId, player1, player2);

        // Update room status
        var updatedRoom = room.Value;
        updatedRoom.Status = GameStatus.InProgress;
        ctx.Db.game_room.RoomId.Update(updatedRoom);

        // Create notifications for both players
        CreateNotification(ctx, player1, NotificationType.GameStarted, $"Game started in {room.Value.RoomName}! You play as Red.", roomId);
        CreateNotification(ctx, player2, NotificationType.GameStarted, $"Game started in {room.Value.RoomName}! You play as Black.", roomId);

        // Notify whose turn it is
        CreateNotification(ctx, player1, NotificationType.YourTurn, "It's your turn! You're playing Red.", roomId);

        Log.Info($"Game started in room {roomId}");
    }

    // Initialize the checkers board with pieces
    private static void InitializeBoard(ReducerContext ctx, uint gameId, Identity player1, Identity player2)
    {
        // Red pieces (player1) on rows 0-2
        for (int row = 0; row < 3; row++)
        {
            for (int col = 0; col < 8; col++)
            {
                // Checkers pieces only on dark squares
                if ((row + col) % 2 == 1)
                {
                    ctx.Db.checkers_piece.Insert(new CheckersPiece
                    {
                        GameId = gameId,
                        Owner = player1,
                        Row = row,
                        Col = col,
                        Color = PieceColor.Red,
                        Type = PieceType.Normal,
                        IsActive = true
                    });
                }
            }
        }

        // Black pieces (player2) on rows 5-7
        for (int row = 5; row < 8; row++)
        {
            for (int col = 0; col < 8; col++)
            {
                if ((row + col) % 2 == 1)
                {
                    ctx.Db.checkers_piece.Insert(new CheckersPiece
                    {
                        GameId = gameId,
                        Owner = player2,
                        Row = row,
                        Col = col,
                        Color = PieceColor.Black,
                        Type = PieceType.Normal,
                        IsActive = true
                    });
                }
            }
        }
    }

    // Make a move
    [Reducer]
    public static void MakeMove(ReducerContext ctx, uint gameId, int fromRow, int fromCol, int toRow, int toCol)
    {
        Log.Info($"MakeMove called: gameId={gameId}, from=({fromRow},{fromCol}), to=({toRow},{toCol}), player={ctx.Sender}");

        var game = ctx.Db.game.GameId.Find(gameId);
        if (!game.HasValue)
        {
            Log.Error("Game not found");
            throw new Exception("Game not found");
        }

        // Verify it's player's turn
        if (game.Value.CurrentTurn != ctx.Sender)
        {
            Log.Error($"Not player's turn. Current turn: {game.Value.CurrentTurn}");
            throw new Exception("Not your turn");
        }

        // Check game is in progress
        var room = ctx.Db.game_room.RoomId.Find(gameId);
        if (!room.HasValue || room.Value.Status != GameStatus.InProgress)
        {
            throw new Exception("Game not in progress");
        }

        // Find the piece
        var piece = ctx.Db.checkers_piece.Iter()
            .FirstOrDefault(p => p.GameId == gameId &&
                                p.Row == fromRow &&
                                p.Col == fromCol &&
                                p.IsActive);

        if (piece.PieceId == 0)
        {
            Log.Error($"No piece found at ({fromRow},{fromCol})");
            throw new Exception("No piece at source position");
        }

        Log.Info($"Found piece: PieceId={piece.PieceId}, Owner={piece.Owner}, Color={piece.Color}, Type={piece.Type}");

        if (piece.Owner != ctx.Sender)
        {
            Log.Error($"Piece owner mismatch. Piece owner: {piece.Owner}, Sender: {ctx.Sender}");
            throw new Exception("Not your piece");
        }

        // Validate move
        Log.Info($"Validating move to ({toRow},{toCol})");
        var validation = ValidateMove(ctx, game.Value, piece, toRow, toCol);
        if (!validation.IsValid)
        {
            Log.Error($"Move validation failed: {validation.Error}");
            throw new Exception($"Invalid move: {validation.Error}");
        }

        Log.Info($"Move validated successfully. IsCapture: {validation.IsCapture}");

        // Check for forced jumps rule
        if (game.Value.ForcedJumps)
        {
            var hasCaptures = HasAvailableCaptures(ctx, game.Value, ctx.Sender);
            if (hasCaptures && !validation.IsCapture)
            {
                throw new Exception("Must make a capture when available");
            }
        }

        // Apply move
        var updatedPiece = piece;
        updatedPiece.Row = toRow;
        updatedPiece.Col = toCol;

        // Promote to king if reached opposite end
        if ((updatedPiece.Color == PieceColor.Red && toRow == 7) ||
            (updatedPiece.Color == PieceColor.Black && toRow == 0))
        {
            updatedPiece.Type = PieceType.King;
        }

        ctx.Db.checkers_piece.PieceId.Update(updatedPiece);

        // Handle capture
        if (validation.IsCapture && validation.CapturedPieceId.HasValue)
        {
            var captured = ctx.Db.checkers_piece.PieceId.Find(validation.CapturedPieceId.Value);
            if (captured.HasValue)
            {
                var updatedCaptured = captured.Value;
                updatedCaptured.IsActive = false;
                ctx.Db.checkers_piece.PieceId.Update(updatedCaptured);
            }
        }

        // Record move
        ctx.Db.move_history.Insert(new MoveHistory
        {
            GameId = gameId,
            Player = ctx.Sender,
            FromRow = fromRow,
            FromCol = fromCol,
            ToRow = toRow,
            ToCol = toCol,
            WasCapture = validation.IsCapture,
            Timestamp = ctx.Timestamp
        });

        // Update room activity timestamp
        var updatedRoomForActivity = room.Value;
        updatedRoomForActivity.LastActivityAt = ctx.Timestamp;
        ctx.Db.game_room.RoomId.Update(updatedRoomForActivity);

        // Check for multi-jump
        bool hasMoreCaptures = false;
        if (game.Value.MultiJump && validation.IsCapture)
        {
            // Check if this piece can capture again from new position
            hasMoreCaptures = CanPieceCaptureFrom(ctx, game.Value, updatedPiece, toRow, toCol);
        }

        // If no more captures, check win condition and switch turns
        if (!hasMoreCaptures)
        {
            var updatedGame = game.Value;
            // Check for win condition
            if (CheckWinCondition(ctx, updatedGame))
            {
                updatedGame.Winner = ctx.Sender.ToString();
                Log.Info($"Game won! Winner: {updatedGame.Winner}");
                var updatedRoom = room.Value;
                updatedRoom.Status = GameStatus.Finished;
                ctx.Db.game_room.RoomId.Update(updatedRoom);

                // Update player stats for both players
                var moves = ctx.Db.move_history.Iter()
                    .Where(m => m.GameId == gameId)
                    .ToList();

                var winner = ctx.Sender;
                var loser = (winner == updatedGame.Player1) ? updatedGame.Player2 : updatedGame.Player1;

                var winnerMoves = (uint)moves.Count(m => m.Player == winner);
                var loserMoves = (uint)moves.Count(m => m.Player == loser);
                var winnerCaptures = (uint)moves.Count(m => m.Player == winner && m.WasCapture);
                var loserCaptures = (uint)moves.Count(m => m.Player == loser && m.WasCapture);

                UpdatePlayerStats(ctx, winner, won: true, draw: false, winnerMoves, winnerCaptures);
                UpdatePlayerStats(ctx, loser, won: false, draw: false, loserMoves, loserCaptures);

                // Notify both players of game end
                var opponent = loser;
                CreateNotification(ctx, ctx.Sender, NotificationType.GameFinished, "Congratulations! You won the game!", gameId);
                CreateNotification(ctx, opponent, NotificationType.GameFinished, "Game over. You lost.", gameId);
            }
            else
            {
                // Switch turns
                var nextPlayer = (updatedGame.CurrentTurn == updatedGame.Player1) ? updatedGame.Player2 : updatedGame.Player1;
                updatedGame.CurrentTurn = nextPlayer;

                // Notify next player it's their turn
                CreateNotification(ctx, nextPlayer, NotificationType.YourTurn, "It's your turn!", gameId);
            }

            ctx.Db.game.GameId.Update(updatedGame);
        }

        Log.Info($"Move made in game {gameId}: ({fromRow},{fromCol}) -> ({toRow},{toCol})");
    }

    // Validation result
    private class MoveValidation
    {
        public bool IsValid { get; set; }
        public string? Error { get; set; }
        public bool IsCapture { get; set; }
        public uint? CapturedPieceId { get; set; }
    }

    // Validate a checkers move
    private static MoveValidation ValidateMove(ReducerContext ctx, Game game, CheckersPiece piece, int toRow, int toCol)
    {
        // Check destination is on board
        if (toRow < 0 || toRow > 7 || toCol < 0 || toCol > 7)
        {
            return new MoveValidation { IsValid = false, Error = "Destination off board" };
        }

        // Check destination is empty
        var destPiece = ctx.Db.checkers_piece.Iter()
            .FirstOrDefault(p => p.GameId == game.GameId &&
                                p.Row == toRow &&
                                p.Col == toCol &&
                                p.IsActive);

        if (destPiece.PieceId != 0)
        {
            Log.Info($"Destination ({toRow},{toCol}) occupied by piece {destPiece.PieceId}");
            return new MoveValidation { IsValid = false, Error = "Destination occupied" };
        }

        int rowDiff = toRow - piece.Row;
        int colDiff = toCol - piece.Col;
        int absRowDiff = Math.Abs(rowDiff);
        int absColDiff = Math.Abs(colDiff);

        // Must be diagonal
        if (absRowDiff != absColDiff)
        {
            return new MoveValidation { IsValid = false, Error = "Must move diagonally" };
        }

        // Normal pieces can only move forward
        if (piece.Type == PieceType.Normal)
        {
            int expectedDirection = (piece.Color == PieceColor.Red) ? 1 : -1;
            if (Math.Sign(rowDiff) != expectedDirection)
            {
                return new MoveValidation { IsValid = false, Error = "Normal pieces can only move forward" };
            }
        }

        // Simple move (1 square diagonal)
        if (absRowDiff == 1)
        {
            return new MoveValidation { IsValid = true, IsCapture = false };
        }

        // Capture move (2 squares diagonal)
        if (absRowDiff == 2)
        {
            int midRow = piece.Row + rowDiff / 2;
            int midCol = piece.Col + colDiff / 2;

            var capturedPiece = ctx.Db.checkers_piece.Iter()
                .FirstOrDefault(p => p.GameId == game.GameId &&
                                    p.Row == midRow &&
                                    p.Col == midCol &&
                                    p.IsActive &&
                                    p.Owner != piece.Owner);

            if (capturedPiece.PieceId != 0)
            {
                return new MoveValidation
                {
                    IsValid = true,
                    IsCapture = true,
                    CapturedPieceId = capturedPiece.PieceId
                };
            }

            return new MoveValidation { IsValid = false, Error = "No piece to capture" };
        }

        return new MoveValidation { IsValid = false, Error = "Invalid move distance" };
    }

    // Check if player has any available captures
    private static bool HasAvailableCaptures(ReducerContext ctx, Game game, Identity player)
    {
        var pieces = ctx.Db.checkers_piece.Iter()
            .Where(p => p.GameId == game.GameId && p.Owner == player && p.IsActive)
            .ToList();

        foreach (var piece in pieces)
        {
            if (CanPieceCaptureFrom(ctx, game, piece, piece.Row, piece.Col))
            {
                return true;
            }
        }

        return false;
    }

    // Check if a piece can capture from a given position
    private static bool CanPieceCaptureFrom(ReducerContext ctx, Game game, CheckersPiece piece, int fromRow, int fromCol)
    {
        // Check all 4 diagonal capture directions
        int[][] directions = {
            new[] { 2, 2 }, new[] { 2, -2 },
            new[] { -2, 2 }, new[] { -2, -2 }
        };

        foreach (var dir in directions)
        {
            int toRow = fromRow + dir[0];
            int toCol = fromCol + dir[1];

            // Skip if out of bounds
            if (toRow < 0 || toRow > 7 || toCol < 0 || toCol > 7)
                continue;

            // For normal pieces, check direction
            if (piece.Type == PieceType.Normal)
            {
                int expectedDirection = (piece.Color == PieceColor.Red) ? 1 : -1;
                if (Math.Sign(dir[0]) != expectedDirection)
                    continue;
            }

            // Check if destination is empty
            var destPiece = ctx.Db.checkers_piece.Iter()
                .FirstOrDefault(p => p.GameId == game.GameId &&
                                    p.Row == toRow &&
                                    p.Col == toCol &&
                                    p.IsActive);

            if (destPiece.PieceId != 0)
                continue;

            // Check if there's an enemy piece to capture
            int midRow = fromRow + dir[0] / 2;
            int midCol = fromCol + dir[1] / 2;

            var capturedPiece = ctx.Db.checkers_piece.Iter()
                .FirstOrDefault(p => p.GameId == game.GameId &&
                                    p.Row == midRow &&
                                    p.Col == midCol &&
                                    p.IsActive &&
                                    p.Owner != piece.Owner);

            if (capturedPiece.PieceId != 0)
            {
                return true;
            }
        }

        return false;
    }

    // Check if the game is over (one player has no pieces or no valid moves)
    private static bool CheckWinCondition(ReducerContext ctx, Game game)
    {
        var player1Pieces = ctx.Db.checkers_piece.Iter()
            .Where(p => p.GameId == game.GameId && p.Owner == game.Player1 && p.IsActive)
            .ToList();

        var player2Pieces = ctx.Db.checkers_piece.Iter()
            .Where(p => p.GameId == game.GameId && p.Owner == game.Player2 && p.IsActive)
            .ToList();

        // Win by elimination
        if (player1Pieces.Count == 0 || player2Pieces.Count == 0)
        {
            return true;
        }

        // Win by opponent having no valid moves
        var opponent = (game.CurrentTurn == game.Player1) ? game.Player2 : game.Player1;
        var opponentPieces = (game.CurrentTurn == game.Player1) ? player2Pieces : player1Pieces;

        foreach (var piece in opponentPieces)
        {
            if (HasValidMoves(ctx, game, piece))
            {
                return false; // Opponent has at least one valid move
            }
        }

        return true; // Opponent has no valid moves
    }

    // Check if a piece has any valid moves
    private static bool HasValidMoves(ReducerContext ctx, Game game, CheckersPiece piece)
    {
        // Check all 4 diagonal directions for both simple moves and captures
        int[][] directions = {
            new[] { 1, 1 }, new[] { 1, -1 },
            new[] { -1, 1 }, new[] { -1, -1 },
            new[] { 2, 2 }, new[] { 2, -2 },
            new[] { -2, 2 }, new[] { -2, -2 }
        };

        foreach (var dir in directions)
        {
            int toRow = piece.Row + dir[0];
            int toCol = piece.Col + dir[1];

            // Skip if out of bounds
            if (toRow < 0 || toRow > 7 || toCol < 0 || toCol > 7)
                continue;

            var validation = ValidateMove(ctx, game, piece, toRow, toCol);
            if (validation.IsValid)
            {
                return true;
            }
        }

        return false;
    }
}
