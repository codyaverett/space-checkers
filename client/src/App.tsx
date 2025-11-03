import { useState, useEffect, useRef } from 'react';
import { RoomLobby } from './components/RoomLobby';
import { GameRoom } from './components/GameRoom';
import { Notifications } from './components/Notifications';
import './styles.css';
import { DbConnection, GameRoom as GameRoomType, Game, CheckersPiece, RoomMember, MoveHistory, Notification, PlayerStats } from './index';

// Dynamically construct WebSocket URL based on current page URL
const getWebSocketURL = () => {
  const envUrl = import.meta.env.VITE_SPACETIME_URI;

  // If env variable is set and not empty, use it
  if (envUrl && envUrl.trim() !== '') {
    return envUrl;
  }

  // Otherwise, construct dynamically from window.location
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const path = '/space-checkers';

  return `${protocol}//${host}${path}`;
};

const SPACETIME_URL = getWebSocketURL();
const DATABASE_NAME = import.meta.env.VITE_MODULE_NAME || 'checkers-game';

console.log('🔌 SpacetimeDB WebSocket URL:', SPACETIME_URL);

function App() {
  const [connected, setConnected] = useState(false);
  const [identity, setIdentity] = useState<string | null>(null);
  const [currentRoomId, setCurrentRoomId] = useState<number | null>(null);
  const [connection, setConnection] = useState<DbConnection | null>(null);
  const connectionRef = useRef<DbConnection | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  // SpacetimeDB state
  const [rooms, setRooms] = useState<GameRoomType[]>([]);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [pieces, setPieces] = useState<CheckersPiece[]>([]);
  const [moves, setMoves] = useState<MoveHistory[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [playerStats, setPlayerStats] = useState<PlayerStats[]>([]);

  // Initialize SpacetimeDB connection
  useEffect(() => {
    // Only create connection once
    if (connectionRef.current) {
      console.log('⚠️ Connection already exists, skipping...');
      return;
    }

    console.log('🔌 Creating new connection...');
    const token = localStorage.getItem('spacetime_token');

    const conn = DbConnection.builder()
      .withUri(SPACETIME_URL)
      .withModuleName(DATABASE_NAME)
      .onConnect((dbConn, identity, token) => {
        console.log('✅ Connected to SpacetimeDB', { identity: identity.toHexString() });
        setIdentity(identity.toHexString());
        setConnected(true);
        localStorage.setItem('spacetime_token', token);

        // Store connection immediately
        connectionRef.current = dbConn;

        // Load initial data from cache with retry logic
        let retryCount = 0;
        const maxRetries = 20; // Max 2 seconds (20 * 100ms)

        const loadData = () => {
          try {
            console.log('🔍 Loading data from cache...');
            console.log('db object:', dbConn.db);
            console.log('db object keys:', Object.keys(dbConn.db || {}));

            const db = dbConn.db;
            if (!db?.gameRoom) {
              if (retryCount < maxRetries) {
                retryCount++;
                console.warn(`⚠️ Tables not available yet, retrying... (${retryCount}/${maxRetries})`);
                setTimeout(loadData, 100);
                return;
              } else {
                console.error('❌ Tables not available after maximum retries');
                console.error('db object at failure:', db);
                return;
              }
            }

            console.log('✅ gameRoom table found:', db.gameRoom);
            console.log('gameRoom table count:', db.gameRoom.count());

            const roomsData = Array.from(db.gameRoom.iter());
            console.log('📊 Rooms from cache:', roomsData.length);
            console.log('All rooms data:', roomsData);
            if (roomsData.length > 0) {
              console.log('First room:', roomsData[0]);
            }

            setRooms(roomsData);
            setGames(Array.from(db.game.iter()));
            setMembers(Array.from(db.roomMember.iter()));
            setPieces(Array.from(db.checkersPiece.iter()));
            setMoves(Array.from(db.moveHistory.iter()));
            setNotifications(Array.from(db.notification.iter()));
            setPlayerStats(Array.from(db.playerStats.iter()));
            console.log('✅ Data loaded and state updated');
          } catch (error) {
            console.error('❌ Error loading data:', error);
            console.error('Error stack:', error);
          }
        };

        // Subscribe to all tables first
        console.log('📡 Setting up subscription to all tables...');
        try {
          dbConn.subscriptionBuilder()
            .onApplied((ctx) => {
              console.log('✅ Subscription applied!');

              // Set up event handlers for all tables
              if (ctx.db?.gameRoom) {
                console.log('🎯 Setting up event handlers...');

                ctx.db.gameRoom.onInsert((insertCtx, room) => {
                  console.log('🆕 Room inserted:', room);
                  setRooms(prev => {
                    if (prev.find(r => r.roomId === room.roomId)) return prev;
                    return [...prev, room];
                  });
                });

                ctx.db.gameRoom.onUpdate((updateCtx, oldRoom, newRoom) => {
                  console.log('📝 Room updated:', newRoom);
                  setRooms(prev => prev.map(r => r.roomId === newRoom.roomId ? newRoom : r));
                });

                ctx.db.gameRoom.onDelete((deleteCtx, room) => {
                  console.log('🗑️ Room deleted:', room);
                  setRooms(prev => prev.filter(r => r.roomId !== room.roomId));
                });
              }

              if (ctx.db?.game) {
                ctx.db.game.onInsert((insertCtx, game) => {
                  console.log('🆕 Game inserted:', game);
                  setGames(prev => {
                    if (prev.find(g => g.gameId === game.gameId)) return prev;
                    return [...prev, game];
                  });
                });

                ctx.db.game.onUpdate((updateCtx, oldGame, newGame) => {
                  console.log('📝 Game updated:', newGame);
                  setGames(prev => prev.map(g => g.gameId === newGame.gameId ? newGame : g));
                });
              }

              if (ctx.db?.roomMember) {
                ctx.db.roomMember.onInsert((insertCtx, member) => {
                  console.log('🆕 Member inserted:', member);
                  setMembers(prev => {
                    if (prev.find(m => m.memberId === member.memberId)) return prev;
                    return [...prev, member];
                  });

                  // If this member is the current user, switch to their room
                  if (member.playerIdentity.toHexString() === dbConn.identity?.toHexString()) {
                    console.log('✅ Successfully joined room:', member.roomId);
                    console.log('pendingJoinRef.current:', pendingJoinRef.current);

                    // Clear the timeout for this room
                    const timeoutKey = `joinTimeout_${member.roomId}`;
                    const timeout = (window as any)[timeoutKey];
                    console.log('Timeout found:', !!timeout, 'for key:', timeoutKey);
                    if (timeout) {
                      clearTimeout(timeout);
                      delete (window as any)[timeoutKey];
                      console.log('✓ Cleared timeout');
                    } else {
                      console.warn('⚠️ No timeout found to clear!');
                    }

                    // Call success callback if this was a pending join
                    if (pendingJoinRef.current && pendingJoinRef.current.roomId === member.roomId) {
                      console.log('✓ Calling success callback');
                      pendingJoinRef.current.onSuccess();
                      pendingJoinRef.current = null;
                    } else {
                      console.warn('⚠️ No pending join or wrong room ID');
                    }

                    setCurrentRoomId(member.roomId);
                    setJoinError(null); // Clear any previous errors
                  }
                });

                ctx.db.roomMember.onDelete((deleteCtx, member) => {
                  console.log('🗑️ Member deleted:', member);
                  setMembers(prev => prev.filter(m => m.memberId !== member.memberId));

                  // If current user was removed, go back to lobby
                  if (member.playerIdentity.toHexString() === dbConn.identity?.toHexString()) {
                    console.log('⬅️ Left room:', member.roomId);
                    setCurrentRoomId(null);
                  }
                });
              }

              if (ctx.db?.checkersPiece) {
                ctx.db.checkersPiece.onInsert((insertCtx, piece) => {
                  console.log('🎲 Piece inserted:', piece);
                  setPieces(prev => {
                    if (prev.find(p => p.pieceId === piece.pieceId)) return prev;
                    return [...prev, piece];
                  });
                });

                ctx.db.checkersPiece.onUpdate((updateCtx, oldPiece, newPiece) => {
                  console.log('🔄 Piece updated:', {
                    old: { id: oldPiece.pieceId, row: oldPiece.row, col: oldPiece.col },
                    new: { id: newPiece.pieceId, row: newPiece.row, col: newPiece.col }
                  });
                  setPieces(prev => {
                    const updated = prev.map(p => p.pieceId === newPiece.pieceId ? newPiece : p);
                    console.log('Updated pieces array:', updated.length, 'pieces');
                    return updated;
                  });
                });
              }

              if (ctx.db?.moveHistory) {
                ctx.db.moveHistory.onInsert((insertCtx, move) => {
                  setMoves(prev => {
                    if (prev.find(m => m.moveId === move.moveId)) return prev;
                    return [...prev, move];
                  });
                });
              }

              if (ctx.db?.notification) {
                ctx.db.notification.onInsert((insertCtx, notification) => {
                  console.log('🔔 Notification inserted:', notification);
                  setNotifications(prev => {
                    if (prev.find(n => n.notificationId === notification.notificationId)) return prev;
                    return [...prev, notification];
                  });
                });

                ctx.db.notification.onUpdate((updateCtx, oldNotification, newNotification) => {
                  console.log('📝 Notification updated:', newNotification);
                  setNotifications(prev => prev.map(n =>
                    n.notificationId === newNotification.notificationId ? newNotification : n
                  ));
                });

                ctx.db.notification.onDelete((deleteCtx, notification) => {
                  console.log('🗑️ Notification deleted:', notification);
                  setNotifications(prev => prev.filter(n => n.notificationId !== notification.notificationId));
                });
              }

              if (ctx.db?.playerStats) {
                ctx.db.playerStats.onInsert((insertCtx, stats) => {
                  console.log('📊 Player stats inserted:', stats);
                  setPlayerStats(prev => {
                    if (prev.find(s => s.playerId.toHexString() === stats.playerId.toHexString())) return prev;
                    return [...prev, stats];
                  });
                });

                ctx.db.playerStats.onUpdate((updateCtx, oldStats, newStats) => {
                  console.log('📊 Player stats updated:', newStats);
                  setPlayerStats(prev => prev.map(s =>
                    s.playerId.toHexString() === newStats.playerId.toHexString() ? newStats : s
                  ));
                });
              }

              // Set up reducer event listeners for error handling
              if (dbConn.reducers) {
                dbConn.reducers.onJoinRoom((ctx, roomId, password) => {
                  // Check if this was an error (status will be in the event)
                  const event = (ctx as any).event;
                  if (event?.status === 'failed') {
                    console.error('❌ JoinRoom failed:', event.message);
                    const errorMsg = event.message || 'Failed to join room';

                    if (errorMsg.includes('Invalid password')) {
                      setJoinError('❌ Invalid password');
                    } else if (errorMsg.includes('Room not found')) {
                      setJoinError('❌ Room not found');
                    } else if (errorMsg.includes('Already in this room')) {
                      setJoinError('❌ Already in this room');
                    } else {
                      setJoinError(`❌ ${errorMsg}`);
                    }

                    // Clear error after 5 seconds
                    setTimeout(() => setJoinError(null), 5000);
                  } else if (event?.status === 'committed') {
                    console.log('✅ Successfully joined room');
                  }
                });
              }

              console.log('✅ Event handlers set up successfully');
            })
            .onError((ctx) => {
              console.error('❌ Subscription error');
              console.error('Error context:', ctx);
            })
            .subscribeToAllTables();

          console.log('📡 Subscription to all tables initiated');
        } catch (error) {
          console.error('Failed to create subscription:', error);
        }
      })
      .onDisconnect(() => {
        console.log('❌ Disconnected from SpacetimeDB');
        setConnected(false);
      });

    if (token) {
      conn.withToken(token);
    }

    const builtConnection = conn.build();
    connectionRef.current = builtConnection;
    setConnection(builtConnection);

    return () => {
      console.log('🧹 Cleanup called, but keeping connection alive...');
      // Don't disconnect on cleanup in Strict Mode
    };
  }, []);

  // Filter data for current room
  const room = currentRoomId ? rooms.find(r => r.roomId === currentRoomId) || null : null;
  const game = currentRoomId ? games.find(g => g.gameId === currentRoomId) || null : null;
  const roomMembers = currentRoomId ? members.filter(m => m.roomId === currentRoomId) : [];
  const gamePieces = game ? pieces.filter(p => p.gameId === game.gameId) : [];
  const gameMoves = game ? moves.filter(m => m.gameId === game.gameId) : [];

  const pendingJoinRef = useRef<{roomId: number, onError: (msg: string) => void, onSuccess: () => void} | null>(null);

  const handleJoinRoom = (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => {
    if (password && connection && identity) {
      console.log(`🚪 Joining room ${roomId}...`);
      console.log(`Current members in state:`, members.map(m => ({room: m.roomId, identity: m.playerIdentity.toHexString()})));
      console.log(`My identity:`, identity);

      // Check if user is already in THIS specific room
      const myMembershipInThisRoom = members.find(m =>
        m.playerIdentity.toHexString() === identity && m.roomId === roomId
      );

      if (myMembershipInThisRoom) {
        console.log(`✓ Already in room ${roomId}, switching view`);
        setCurrentRoomId(roomId);
        onSuccess();
        return;
      }

      // Check if user is in a DIFFERENT room
      const myMembershipElsewhere = members.find(m =>
        m.playerIdentity.toHexString() === identity && m.roomId !== roomId
      );

      if (myMembershipElsewhere) {
        console.log(`⚠️ In room ${myMembershipElsewhere.roomId}, leaving first...`);
        // Leave current room first
        connection.reducers.leaveRoom(myMembershipElsewhere.roomId);
        // Wait a bit for leave to complete
        setTimeout(() => {
          tryJoinRoom(roomId, password, onError, onSuccess);
        }, 500);
      } else {
        console.log(`✓ Not in any room, joining directly`);
        tryJoinRoom(roomId, password, onError, onSuccess);
      }
    }
  };

  const tryJoinRoom = (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => {
    console.log(`🚪 Attempting join to room ${roomId}...`);

    // Store pending join info
    pendingJoinRef.current = { roomId, onError, onSuccess };
    console.log('Set pendingJoinRef.current:', pendingJoinRef.current);

    connection?.reducers.joinRoom(roomId, password);

    // Set a timeout - if we don't get a member insert event in 3 seconds, assume it failed
    const timeoutKey = `joinTimeout_${roomId}`;
    const timeout = setTimeout(() => {
      console.log('⏰ Timeout fired for room', roomId);
      console.log('pendingJoinRef.current at timeout:', pendingJoinRef.current);

      if (pendingJoinRef.current && pendingJoinRef.current.roomId === roomId) {
        console.error('❌ Join timed out - likely invalid password');
        const errorCallback = pendingJoinRef.current.onError;
        pendingJoinRef.current = null;
        errorCallback('❌ Invalid password');
      } else {
        console.log('✓ Timeout ignored - join already completed or different room');
      }
    }, 3000);

    // Store timeout so we can clear it if join succeeds
    (window as any)[timeoutKey] = timeout;
    console.log('Set timeout with key:', timeoutKey);
  };

  const handleJoinAsSpectator = (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => {
    if (password && connection && identity) {
      console.log(`👁️ Joining room ${roomId} as spectator...`);

      // Check if user is already in THIS specific room
      const myMembershipInThisRoom = members.find(m =>
        m.playerIdentity.toHexString() === identity && m.roomId === roomId
      );

      if (myMembershipInThisRoom) {
        console.log(`✓ Already in room ${roomId}, switching view`);
        setCurrentRoomId(roomId);
        onSuccess();
        return;
      }

      // Check if user is in a DIFFERENT room
      const myMembershipElsewhere = members.find(m =>
        m.playerIdentity.toHexString() === identity && m.roomId !== roomId
      );

      if (myMembershipElsewhere) {
        console.log(`⚠️ In room ${myMembershipElsewhere.roomId}, leaving first...`);
        // Leave current room first
        connection.reducers.leaveRoom(myMembershipElsewhere.roomId);
        // Wait a bit for leave to complete
        setTimeout(() => {
          tryJoinAsSpectator(roomId, password, onError, onSuccess);
        }, 500);
      } else {
        console.log(`✓ Not in any room, joining as spectator directly`);
        tryJoinAsSpectator(roomId, password, onError, onSuccess);
      }
    }
  };

  const tryJoinAsSpectator = (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => {
    console.log(`👁️ Attempting spectator join to room ${roomId}...`);

    // Store pending join info
    pendingJoinRef.current = { roomId, onError, onSuccess };

    connection?.reducers.joinAsSpectator(roomId, password);

    // Set a timeout - if we don't get a member insert event in 3 seconds, assume it failed
    const timeoutKey = `joinTimeout_${roomId}`;
    const timeout = setTimeout(() => {
      if (pendingJoinRef.current && pendingJoinRef.current.roomId === roomId) {
        console.error('❌ Spectator join timed out - likely invalid password');
        const errorCallback = pendingJoinRef.current.onError;
        pendingJoinRef.current = null;
        errorCallback('❌ Invalid password');
      }
    }, 3000);

    // Store timeout so we can clear it if join succeeds
    (window as any)[timeoutKey] = timeout;
  };

  const handleLeaveRoom = () => {
    if (currentRoomId !== null && connection) {
      connection.reducers.leaveRoom(currentRoomId);
      setCurrentRoomId(null);
    }
  };

  const handleDeleteRoom = (roomId: number) => {
    if (connection) {
      console.log(`🗑️ Deleting room ${roomId}...`);
      try {
        connection.reducers.deleteRoom(roomId);
        console.log('✅ Delete room reducer called');
      } catch (err: any) {
        console.error('❌ Error deleting room:', err);
      }
    }
  };

  const handleNotificationClick = (notification: Notification) => {
    console.log('🔔 Notification clicked:', notification);

    // If notification has a roomId, navigate to that room
    if (notification.roomId) {
      const room = rooms.find(r => r.roomId === notification.roomId);
      if (room) {
        // Check if already in the room
        const alreadyInRoom = currentRoomId === notification.roomId;
        if (!alreadyInRoom) {
          // Check if user is a member of this room
          const isMember = members.find(
            m => m.roomId === notification.roomId && m.playerIdentity.toHexString() === identity
          );

          if (isMember) {
            // Already a member, just navigate
            setCurrentRoomId(notification.roomId);
          } else {
            // Not a member, go to lobby so they can see the room
            setCurrentRoomId(null);
          }
        }
      }
    }
  };

  // Periodic cleanup of old rooms
  useEffect(() => {
    if (!connection) return;

    // Initial cleanup
    console.log('🧹 Running initial cleanup...');
    try {
      connection.reducers.cleanupOldRooms();
    } catch (err: any) {
      console.error('❌ Error in initial cleanup:', err);
    }

    // Set up periodic cleanup every 5 minutes
    const cleanupInterval = setInterval(() => {
      console.log('🧹 Running periodic cleanup...');
      try {
        connection.reducers.cleanupOldRooms();
      } catch (err: any) {
        console.error('❌ Error in periodic cleanup:', err);
      }
    }, 5 * 60 * 1000); // 5 minutes

    return () => {
      clearInterval(cleanupInterval);
    };
  }, [connection]);

  return (
    <div className="app">
      <div className="container">
        <div className="app-header">
          <h1>🎮 SpacetimeDB Checkers</h1>

          <div className="app-header-right">
            {connected && connection && identity && (
              <Notifications
                connection={connection}
                notifications={notifications}
                currentUserIdentity={identity}
                onNotificationClick={handleNotificationClick}
              />
            )}

            <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
              {connected ? (
                <>
                  ✅ Connected • Identity: {identity?.substring(0, 8)}...
                </>
              ) : (
                <>⏳ Connecting to SpacetimeDB...</>
              )}
            </div>
          </div>
        </div>

        {!connected || !connection ? (
          <div className="loading">
            <div className="spinner"></div>
            <p>
              Make sure SpacetimeDB is running and the module is published.
              <br />
              See README.md for setup instructions.
            </p>
          </div>
        ) : currentRoomId === null ? (
          <RoomLobby
            connection={connection}
            rooms={rooms}
            members={members}
            playerStats={playerStats}
            currentUserIdentity={identity || ''}
            onJoinRoom={handleJoinRoom}
            onJoinAsSpectator={handleJoinAsSpectator}
            onDeleteRoom={handleDeleteRoom}
            joinError={joinError}
            onClearJoinError={() => setJoinError(null)}
          />
        ) : room ? (
          <GameRoom
            connection={connection}
            room={room}
            game={game}
            members={roomMembers}
            pieces={gamePieces}
            moves={gameMoves}
            currentUserIdentity={identity || ''}
            onLeaveRoom={handleLeaveRoom}
          />
        ) : (
          <div className="loading">
            <div className="spinner"></div>
            <p>Loading room...</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
