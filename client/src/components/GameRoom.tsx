import { GameBoard } from './GameBoard';
import { PlayersList } from './PlayersList';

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

      <div className="game-content">
        <PlayersList
          members={members}
          currentTurn={game?.currentTurn}
          currentUserIdentity={currentUserIdentity}
        />

        <div>
          {room.status?.tag === 'Waiting' ? (
            <div className="loading">
              <h3>Waiting for another player to join...</h3>
              <div className="spinner"></div>
            </div>
          ) : room.status?.tag === 'InProgress' && game ? (
            <GameBoard
              connection={connection}
              gameId={game.gameId}
              pieces={pieces}
              game={game}
              currentUserIdentity={currentUserIdentity}
              isSpectator={isSpectator}
            />
          ) : room.status?.tag === 'Finished' ? (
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
          ) : null}
        </div>

        <div className="game-status">
          <h3>Move History</h3>
          <div className="move-history">
            {moves.length === 0 ? (
              <p>No moves yet</p>
            ) : (
              moves
                .sort((a, b) => b.moveId - a.moveId)
                .map((move) => {
                  const playerMember = members.find(
                    (m) => m.playerIdentity.toHexString() === move.player.toHexString()
                  );
                  const playerColor = playerMember?.color?.tag === 'Red' ? 'Red' : 'Black';

                  return (
                    <div
                      key={move.moveId}
                      className={`move-item ${move.wasCapture ? 'capture' : ''}`}
                    >
                      {playerColor}: ({move.fromRow},{move.fromCol}) → ({move.toRow},
                      {move.toCol})
                      {move.wasCapture && ' 💥'}
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
