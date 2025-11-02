import { useState } from 'react';

// These will be imported from generated bindings
// import { DbConnection, GameRoom } from '../module_bindings';

interface RoomLobbyProps {
  connection: any;  // Will be DbConnection type
  rooms: any[];     // Will be GameRoom[] type
  members: any[];   // Will be RoomMember[] type
  onJoinRoom: (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => void;
  joinError: string | null;
  onClearJoinError: () => void;
}

export function RoomLobby({ connection, rooms, members, onJoinRoom, joinError, onClearJoinError }: RoomLobbyProps) {
  const [roomName, setRoomName] = useState('');
  const [password, setPassword] = useState('');
  const [forcedJumps, setForcedJumps] = useState(true);
  const [multiJump, setMultiJump] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    console.log('Create room clicked!');
    console.log('Connection:', connection);
    console.log('Room name:', roomName);
    console.log('Password:', password);

    if (!roomName.trim()) {
      setError('Room name is required');
      return;
    }

    if (password.length < 3) {
      setError('Password must be at least 3 characters');
      return;
    }

    try {
      console.log('Calling createRoom reducer...');
      console.log('connection.reducers:', connection.reducers);
      connection.reducers.createRoom(roomName, password, forcedJumps, multiJump);
      console.log('CreateRoom called successfully');
      setRoomName('');
      setPassword('');
    } catch (err: any) {
      console.error('Error creating room:', err);
      setError(err.message || 'Failed to create room');
    }
  };

  return (
    <div className="room-lobby">
      <div className="create-room-form">
        <h2>Create New Game Room</h2>
        <form onSubmit={handleCreateRoom}>
          <div className="form-group">
            <label htmlFor="roomName">Room Name</label>
            <input
              id="roomName"
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="My Checkers Game"
              maxLength={100}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter room password"
              minLength={3}
            />
          </div>

          <div className="form-group">
            <h3>Game Rules</h3>
            <div className="checkbox-group">
              <input
                id="forcedJumps"
                type="checkbox"
                checked={forcedJumps}
                onChange={(e) => setForcedJumps(e.target.checked)}
              />
              <label htmlFor="forcedJumps">
                Forced Jumps (must capture when possible)
              </label>
            </div>

            <div className="checkbox-group">
              <input
                id="multiJump"
                type="checkbox"
                checked={multiJump}
                onChange={(e) => setMultiJump(e.target.checked)}
              />
              <label htmlFor="multiJump">
                Multi-Jump (consecutive captures in one turn)
              </label>
            </div>
          </div>

          <button type="submit" className="btn btn-primary">
            Create Room
          </button>

          {error && <div className="error-message">{error}</div>}
        </form>
      </div>

      <div className="room-list">
        <h2>Available Rooms</h2>
        {joinError && (
          <div className="error-message" onClick={onClearJoinError}>
            {joinError} (click to dismiss)
          </div>
        )}
        {rooms.length === 0 ? (
          <p>No rooms available. Create one to get started!</p>
        ) : (
          rooms.map((room) => {
            const roomMembers = members.filter(m => m.roomId === room.roomId);
            const playerCount = roomMembers.filter(m => m.role?.tag === 'Player').length;
            return (
              <RoomCard
                key={room.roomId}
                room={room}
                playerCount={playerCount}
                onJoin={onJoinRoom}
              />
            );
          })
        )}
      </div>
    </div>
  );
}

interface RoomCardProps {
  room: any;  // Will be GameRoom type
  playerCount: number;
  onJoin: (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => void;
}

function RoomCard({ room, playerCount, onJoin }: RoomCardProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!password) {
      setError('Password is required');
      return;
    }

    console.log(`🔐 Attempting to join room ${room.roomId} with password`);

    // Show joining status
    setSuccess(true);

    onJoin(
      room.roomId,
      password,
      // onError
      (errorMsg) => {
        console.error('❌ Join error:', errorMsg);
        setError(errorMsg);
        setSuccess(false);
      },
      // onSuccess
      () => {
        console.log('✓ Join successful');
        setPassword(''); // Clear password on success
        setError(null);
        setSuccess(false);
      }
    );
  };

  const getStatusBadge = (status: any) => {
    if (!status?.tag) return null;
    switch (status.tag) {
      case 'Waiting':
        return <span className="status-badge status-waiting">Waiting for Players</span>;
      case 'InProgress':
        return <span className="status-badge status-in-progress">In Progress</span>;
      case 'Finished':
        return <span className="status-badge status-finished">Finished</span>;
      default:
        return null;
    }
  };

  return (
    <div className="room-card">
      <h3>{room.roomName}</h3>

      <div className="room-info">
        <div className="room-info-item">
          <span className="icon">🔒</span>
          Password Protected
        </div>
        <div className="room-info-item">
          <span className="icon">👥</span>
          {playerCount}/2 Players
        </div>
        <div className="room-info-item">
          {getStatusBadge(room.status)}
        </div>
      </div>

      <div className="room-info">
        {room.forcedJumps && (
          <div className="room-info-item">
            <span className="icon">⚡</span>
            Forced Jumps
          </div>
        )}
        {room.multiJump && (
          <div className="room-info-item">
            <span className="icon">🔄</span>
            Multi-Jump
          </div>
        )}
      </div>

      <form onSubmit={handleJoin} className="join-form">
        <div className="form-group">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter room password"
          />
        </div>
        <button type="submit" className="btn btn-success">
          Join
        </button>
      </form>

      {success && !error && <div className="success-message">✓ Joining...</div>}
      {error && <div className="error-message">{error}</div>}
    </div>
  );
}
