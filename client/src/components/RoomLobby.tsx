import { useState } from 'react';
import { Modal } from './Modal';
import { Leaderboard } from './Leaderboard';

// These will be imported from generated bindings
// import { DbConnection, GameRoom } from '../module_bindings';

interface RoomLobbyProps {
  connection: any;  // Will be DbConnection type
  rooms: any[];     // Will be GameRoom[] type
  members: any[];   // Will be RoomMember[] type
  playerStats: any[];  // Player statistics
  currentUserIdentity: string;  // Current user's identity
  onJoinRoom: (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => void;
  onJoinAsSpectator: (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => void;
  onDeleteRoom: (roomId: number) => void;
  joinError: string | null;
  onClearJoinError: () => void;
}

export function RoomLobby({ connection, rooms, members, playerStats, currentUserIdentity, onJoinRoom, onJoinAsSpectator, onDeleteRoom, joinError, onClearJoinError }: RoomLobbyProps) {
  const [roomName, setRoomName] = useState('');
  const [password, setPassword] = useState('');
  const [forcedJumps, setForcedJumps] = useState(true);
  const [multiJump, setMultiJump] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'rooms' | 'leaderboard'>('rooms');

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [rulesFilter, setRulesFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('newest');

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

  // Filter and sort rooms
  const filteredAndSortedRooms = rooms
    .filter((room) => {
      // Search by name
      if (searchQuery && !room.roomName.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }

      // Filter by status
      if (statusFilter !== 'all') {
        if (statusFilter === 'waiting' && room.status?.tag !== 'Waiting') return false;
        if (statusFilter === 'inProgress' && room.status?.tag !== 'InProgress') return false;
        if (statusFilter === 'finished' && room.status?.tag !== 'Finished') return false;
      }

      // Filter by rules
      if (rulesFilter !== 'all') {
        if (rulesFilter === 'forcedJumps' && !room.forcedJumps) return false;
        if (rulesFilter === 'multiJump' && !room.multiJump) return false;
        if (rulesFilter === 'both' && (!room.forcedJumps || !room.multiJump)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'newest') {
        return b.roomId - a.roomId; // Newer rooms have higher IDs
      } else if (sortBy === 'oldest') {
        return a.roomId - b.roomId;
      } else if (sortBy === 'name') {
        return a.roomName.localeCompare(b.roomName);
      }
      return 0;
    });

  return (
    <div className="room-lobby">
      {/* Tab Navigation */}
      <div className="lobby-tabs">
        <button
          className={`lobby-tab ${activeView === 'rooms' ? 'active' : ''}`}
          onClick={() => setActiveView('rooms')}
        >
          🎮 Game Rooms
        </button>
        <button
          className={`lobby-tab ${activeView === 'leaderboard' ? 'active' : ''}`}
          onClick={() => setActiveView('leaderboard')}
        >
          🏆 Leaderboard
        </button>
      </div>

      {/* Rooms View */}
      {activeView === 'rooms' && (
        <>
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
        <h2>Available Rooms ({filteredAndSortedRooms.length})</h2>
        {joinError && (
          <div className="error-message" onClick={onClearJoinError}>
            {joinError} (click to dismiss)
          </div>
        )}

        {/* Search and Filter Controls */}
        <div className="search-filter-container">
          <div className="search-box">
            <input
              type="text"
              placeholder="🔍 Search rooms..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
            {searchQuery && (
              <button
                className="clear-search"
                onClick={() => setSearchQuery('')}
                title="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="filter-controls">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Status</option>
              <option value="waiting">Waiting</option>
              <option value="inProgress">In Progress</option>
              <option value="finished">Finished</option>
            </select>

            <select
              value={rulesFilter}
              onChange={(e) => setRulesFilter(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Rules</option>
              <option value="forcedJumps">Forced Jumps</option>
              <option value="multiJump">Multi-Jump</option>
              <option value="both">Both Rules</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="filter-select"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>

        {filteredAndSortedRooms.length === 0 ? (
          <p>
            {rooms.length === 0
              ? 'No rooms available. Create one to get started!'
              : 'No rooms match your filters. Try adjusting your search.'}
          </p>
        ) : (
          filteredAndSortedRooms.map((room) => {
            const roomMembers = members.filter(m => m.roomId === room.roomId);
            const playerCount = roomMembers.filter(m => m.role?.tag === 'Player').length;
            const spectatorCount = roomMembers.filter(m => m.role?.tag === 'Spectator').length;
            const isCreator = room.creator && room.creator.toHexString() === currentUserIdentity;
            return (
              <RoomCard
                key={room.roomId}
                room={room}
                playerCount={playerCount}
                spectatorCount={spectatorCount}
                isCreator={isCreator}
                onJoin={onJoinRoom}
                onJoinAsSpectator={onJoinAsSpectator}
                onDelete={onDeleteRoom}
              />
            );
          })
        )}
      </div>
        </>
      )}

      {/* Leaderboard View */}
      {activeView === 'leaderboard' && (
        <Leaderboard
          playerStats={playerStats}
          currentUserIdentity={currentUserIdentity}
        />
      )}
    </div>
  );
}

interface RoomCardProps {
  room: any;  // Will be GameRoom type
  playerCount: number;
  spectatorCount: number;
  isCreator: boolean;
  onJoin: (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => void;
  onJoinAsSpectator: (roomId: number, password: string, onError: (error: string) => void, onSuccess: () => void) => void;
  onDelete: (roomId: number) => void;
}

function RoomCard({ room, playerCount, spectatorCount, isCreator, onJoin, onJoinAsSpectator, onDelete }: RoomCardProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!password) {
      setError('Password is required');
      return;
    }

    console.log(`🔐 Attempting to join room ${room.roomId} as player`);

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

  const handleWatch = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!password) {
      setError('Password is required');
      return;
    }

    console.log(`👁️ Attempting to join room ${room.roomId} as spectator`);

    // Show joining status
    setSuccess(true);

    onJoinAsSpectator(
      room.roomId,
      password,
      // onError
      (errorMsg) => {
        console.error('❌ Spectator join error:', errorMsg);
        setError(errorMsg);
        setSuccess(false);
      },
      // onSuccess
      () => {
        console.log('✓ Spectator join successful');
        setPassword(''); // Clear password on success
        setError(null);
        setSuccess(false);
      }
    );
  };

  const handleDelete = () => {
    onDelete(room.roomId);
    setShowDeleteModal(false);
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
    <>
      <div className="room-card">
        <div className="room-card-header">
          <h3>{room.roomName}</h3>
          {isCreator && (
            <button
              className="btn btn-danger btn-small"
              onClick={() => setShowDeleteModal(true)}
              title="Delete room"
            >
              🗑️ Delete
            </button>
          )}
        </div>

        <div className="room-info">
          <div className="room-info-item">
            <span className="icon">🔒</span>
            Password Protected
          </div>
          <div className="room-info-item">
            <span className="icon">👥</span>
            {playerCount}/2 Players
          </div>
          {spectatorCount > 0 && (
            <div className="room-info-item">
              <span className="icon">👁️</span>
              {spectatorCount} Spectator{spectatorCount !== 1 ? 's' : ''}
            </div>
          )}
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

        <div className="join-form">
          <div className="form-group">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter room password"
            />
          </div>
          <div className="join-buttons">
            <button
              onClick={handleJoin}
              className="btn btn-success"
              title="Join as player"
            >
              🎮 Join
            </button>
            <button
              onClick={handleWatch}
              className="btn btn-secondary"
              title="Watch as spectator"
            >
              👁️ Watch
            </button>
          </div>
        </div>

        {success && !error && <div className="success-message">✓ Joining...</div>}
        {error && <div className="error-message">{error}</div>}
      </div>

      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete Room"
        onConfirm={handleDelete}
        confirmText="Delete"
        confirmClassName="btn btn-danger"
      >
        <p>Are you sure you want to delete the room "{room.roomName}"?</p>
        <p>This action cannot be undone.</p>
      </Modal>
    </>
  );
}
