import { useState, useEffect, useRef } from 'react';
import { GameBoard } from './GameBoard';
import { PlayersList } from './PlayersList';
import { MoveHistory } from './MoveHistory';

interface GameRoomProps {
  connection: any;
  room: any;
  game: any;
  members: any[];
  pieces: any[];
  moves: any[];
  currentUserIdentity: string;
  onLeaveRoom: () => void;
}

type TabType = 'players' | 'board' | 'history';

export function GameRoom({
  connection,
  room,
  game,
  members,
  pieces,
  moves,
  currentUserIdentity,
  onLeaveRoom,
}: GameRoomProps) {
  const [activeTab, setActiveTab] = useState<TabType>('board');
  const [isMobile, setIsMobile] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef(0);

  console.log('GameRoom render:', {
    room,
    game,
    members: members.length,
    pieces: pieces.length,
    roomStatus: room?.status?.tag,
    gameExists: !!game
  });

  const currentMember = members.find(
    (m) => m.playerIdentity.toHexString() === currentUserIdentity
  );

  const isSpectator = currentMember?.role?.tag === 'Spectator';

  // Detect mobile screen size
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Swipe gesture handling for tabs
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!isMobile) return;

    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;

    // Swipe threshold
    if (Math.abs(diff) > 50) {
      if (diff > 0) {
        // Swipe left - next tab
        if (activeTab === 'players') setActiveTab('board');
        else if (activeTab === 'board') setActiveTab('history');
      } else {
        // Swipe right - previous tab
        if (activeTab === 'history') setActiveTab('board');
        else if (activeTab === 'board') setActiveTab('players');
      }
    }
  };

  const getStatusText = (status: any) => {
    if (!status?.tag) return 'Unknown';
    switch (status.tag) {
      case 'Waiting':
        return 'Waiting for Players';
      case 'InProgress':
        return 'In Progress';
      case 'Finished':
        return 'Finished';
      default:
        return 'Unknown';
    }
  };

  const getWinnerName = () => {
    if (!game?.winner) return null;

    console.log('🏆 Winner detection:', {
      winner: game.winner,
      winnerType: typeof game.winner,
      members: members.map(m => ({
        identity: m.playerIdentity.toHexString(),
        color: m.color?.tag
      }))
    });

    // Winner could be a string or an Identity object
    const winnerIdentity = typeof game.winner === 'string'
      ? game.winner
      : game.winner.toHexString();

    const winnerMember = members.find(
      (m) => m.playerIdentity.toHexString().toLowerCase() === winnerIdentity.toLowerCase()
    );

    console.log('Winner member found:', winnerMember);

    if (winnerMember) {
      const colorName = winnerMember.color?.tag === 'Red' ? 'Red' : 'Black';
      const isYou = winnerMember.playerIdentity.toHexString() === currentUserIdentity;
      return `${colorName}${isYou ? ' (You)' : ''}`;
    }

    return 'Unknown';
  };

  const renderGameBoard = () => {
    if (room.status?.tag === 'Waiting') {
      return (
        <div className="loading">
          <h3>Waiting for another player to join...</h3>
          <div className="spinner"></div>
        </div>
      );
    } else if (room.status?.tag === 'InProgress' && game) {
      return (
        <GameBoard
          connection={connection}
          gameId={game.gameId}
          pieces={pieces}
          game={game}
          currentUserIdentity={currentUserIdentity}
          isSpectator={isSpectator}
        />
      );
    } else if (room.status?.tag === 'Finished') {
      return (
        <div className="board-container">
          <div className="winner-announcement">
            Game Over! Winner: {getWinnerName()}
          </div>
          {game && (
            <GameBoard
              connection={connection}
              gameId={game.gameId}
              pieces={pieces}
              game={game}
              currentUserIdentity={currentUserIdentity}
              isSpectator={true}
            />
          )}
        </div>
      );
    }
    return null;
  };

  const renderMoveHistory = () => (
    <MoveHistory
      moves={moves}
      members={members}
      currentUserIdentity={currentUserIdentity}
    />
  );

  return (
    <div className="game-room">
      <div className="game-header">
        <div className="game-info">
          <h2>{room.roomName}</h2>
          <div className="game-settings">
            Status: {getStatusText(room.status)} •
            {room.forcedJumps && ' Forced Jumps •'}
            {room.multiJump && ' Multi-Jump •'}
            {isSpectator ? ' Spectator Mode' : ' Player Mode'}
          </div>
        </div>
        <button onClick={onLeaveRoom} className="btn btn-danger">
          Leave Room
        </button>
      </div>

      {/* Mobile Tab Navigation */}
      {isMobile && (
        <div className="tab-navigation">
          <button
            className={`tab-button ${activeTab === 'players' ? 'active' : ''}`}
            onClick={() => setActiveTab('players')}
          >
            👥 Players
          </button>
          <button
            className={`tab-button ${activeTab === 'board' ? 'active' : ''}`}
            onClick={() => setActiveTab('board')}
          >
            🎮 Board
          </button>
          <button
            className={`tab-button ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            📜 History
          </button>
        </div>
      )}

      <div
        ref={tabsRef}
        className={`game-content ${isMobile ? 'mobile-tabs' : ''}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Desktop: Show all three columns */}
        {!isMobile && (
          <>
            <PlayersList
              members={members}
              currentTurn={game?.currentTurn}
              currentUserIdentity={currentUserIdentity}
            />
            <div>{renderGameBoard()}</div>
            {renderMoveHistory()}
          </>
        )}

        {/* Mobile: Show only active tab */}
        {isMobile && (
          <div className="tab-content">
            {activeTab === 'players' && (
              <div className="tab-panel">
                <PlayersList
                  members={members}
                  currentTurn={game?.currentTurn}
                  currentUserIdentity={currentUserIdentity}
                />
              </div>
            )}
            {activeTab === 'board' && (
              <div className="tab-panel">{renderGameBoard()}</div>
            )}
            {activeTab === 'history' && (
              <div className="tab-panel">{renderMoveHistory()}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
