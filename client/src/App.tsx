import { useState, useEffect, useRef } from 'react';
import { RoomLobby } from './components/RoomLobby';
import { GameRoom } from './components/GameRoom';
import './styles.css';
import { DbConnection, GameRoom as GameRoomType, Game, CheckersPiece, RoomMember, MoveHistory } from './module';

const SPACETIME_URL = 'ws://127.0.0.1:3000';
const DATABASE_NAME = 'checkers-game';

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
            .onError((ctx, error) => {
              console.error('❌ Subscription error:', error);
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

  const handleLeaveRoom = () => {
    if (currentRoomId !== null && connection) {
      connection.reducers.leaveRoom(currentRoomId);
      setCurrentRoomId(null);
    }
  };

  return (
    <div className="app">
      <div className="container">
        <h1>🎮 SpacetimeDB Checkers</h1>

        <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
          {connected ? (
            <>
              ✅ Connected • Identity: {identity?.substring(0, 8)}...
            </>
          ) : (
            <>⏳ Connecting to SpacetimeDB...</>
          )}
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
            onJoinRoom={handleJoinRoom}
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
