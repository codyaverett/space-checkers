import { useState, useEffect } from 'react';

interface MoveHistoryProps {
  moves: any[];
  members: any[];
  currentUserIdentity: string;
  onReplayMove?: (moveIndex: number) => void;
}

export function MoveHistory({
  moves,
  members,
  currentUserIdentity,
  onReplayMove,
}: MoveHistoryProps) {
  const [selectedMoveIndex, setSelectedMoveIndex] = useState<number | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const [autoPlayInterval, setAutoPlayInterval] = useState<number | null>(null);

  // Sort moves by moveId (chronological order)
  const sortedMoves = [...moves].sort((a, b) => a.moveId - b.moveId);

  // Stop autoplay when component unmounts or when replay ends
  useEffect(() => {
    return () => {
      if (autoPlayInterval) {
        window.clearInterval(autoPlayInterval);
      }
    };
  }, [autoPlayInterval]);

  // Stop autoplay when reaching the end
  useEffect(() => {
    if (isReplaying && replayIndex >= sortedMoves.length) {
      stopReplay();
    }
  }, [replayIndex, sortedMoves.length, isReplaying]);

  const getPlayerColor = (playerId: any) => {
    const member = members.find((m) => m.playerIdentity.toHexString() === playerId.toHexString());
    return member?.color?.tag === 'Red' ? 'Red' : 'Black';
  };

  const getPlayerName = (playerId: any) => {
    const isMe = playerId.toHexString() === currentUserIdentity;
    const color = getPlayerColor(playerId);
    return isMe ? `${color} (You)` : color;
  };

  const formatMove = (move: any) => {
    const from = `(${move.fromRow},${move.fromCol})`;
    const to = `(${move.toRow},${move.toCol})`;
    return `${from} → ${to}`;
  };

  const formatTime = (timestamp: any) => {
    const date = new Date(timestamp.MicrosecondsSinceUnixEpoch / 1000);
    return date.toLocaleTimeString();
  };

  const handleMoveClick = (index: number) => {
    setSelectedMoveIndex(index);
    if (onReplayMove) {
      onReplayMove(index);
    }
  };

  const startReplay = () => {
    setIsReplaying(true);
    setReplayIndex(0);
    setSelectedMoveIndex(null);

    const interval = window.setInterval(() => {
      setReplayIndex((prev) => {
        const next = prev + 1;
        if (next < sortedMoves.length && onReplayMove) {
          onReplayMove(next - 1);
          setSelectedMoveIndex(next - 1);
        }
        return next;
      });
    }, 1000); // 1 second per move

    setAutoPlayInterval(interval);
  };

  const stopReplay = () => {
    setIsReplaying(false);
    if (autoPlayInterval) {
      window.clearInterval(autoPlayInterval);
      setAutoPlayInterval(null);
    }
  };

  const pauseReplay = () => {
    if (autoPlayInterval) {
      window.clearInterval(autoPlayInterval);
      setAutoPlayInterval(null);
    }
    setIsReplaying(false);
  };

  const stepForward = () => {
    if (replayIndex < sortedMoves.length) {
      const nextIndex = replayIndex;
      setReplayIndex(nextIndex + 1);
      setSelectedMoveIndex(nextIndex);
      if (onReplayMove) {
        onReplayMove(nextIndex);
      }
    }
  };

  const stepBackward = () => {
    if (replayIndex > 0) {
      const prevIndex = replayIndex - 1;
      setReplayIndex(prevIndex);
      setSelectedMoveIndex(prevIndex);
      if (onReplayMove) {
        onReplayMove(prevIndex);
      }
    }
  };

  const resetReplay = () => {
    stopReplay();
    setReplayIndex(0);
    setSelectedMoveIndex(null);
    if (onReplayMove) {
      onReplayMove(-1); // Signal to reset to current state
    }
  };

  const exportGameNotation = () => {
    const notation = sortedMoves
      .map((move, index) => {
        const playerColor = getPlayerColor(move.player);
        const moveNum = index + 1;
        const from = `${move.fromRow}${move.fromCol}`;
        const to = `${move.toRow}${move.toCol}`;
        const capture = move.wasCapture ? 'x' : '-';
        return `${moveNum}. ${playerColor}: ${from}${capture}${to}`;
      })
      .join('\n');

    const blob = new Blob([notation], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `checkers-game-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (sortedMoves.length === 0) {
    return (
      <div className="move-history-container">
        <h3>Move History</h3>
        <p className="no-moves">No moves yet</p>
      </div>
    );
  }

  return (
    <div className="move-history-container">
      <div className="move-history-header">
        <h3>Move History</h3>
        <button
          className="btn btn-small"
          onClick={exportGameNotation}
          title="Export game notation"
        >
          📥 Export
        </button>
      </div>

      {/* Replay Controls */}
      <div className="replay-controls">
        <div className="replay-buttons">
          {!isReplaying ? (
            <>
              <button
                className="btn btn-small btn-primary"
                onClick={startReplay}
                disabled={sortedMoves.length === 0}
                title="Auto-replay all moves"
              >
                ▶️ Play
              </button>
              <button
                className="btn btn-small"
                onClick={stepBackward}
                disabled={replayIndex === 0}
                title="Previous move"
              >
                ⏮️
              </button>
              <button
                className="btn btn-small"
                onClick={stepForward}
                disabled={replayIndex >= sortedMoves.length}
                title="Next move"
              >
                ⏭️
              </button>
              <button
                className="btn btn-small"
                onClick={resetReplay}
                disabled={replayIndex === 0 && selectedMoveIndex === null}
                title="Reset to current state"
              >
                ⏹️
              </button>
            </>
          ) : (
            <button
              className="btn btn-small btn-danger"
              onClick={pauseReplay}
              title="Pause replay"
            >
              ⏸️ Pause
            </button>
          )}
        </div>

        {isReplaying && (
          <div className="replay-progress">
            Replaying: {replayIndex} / {sortedMoves.length}
          </div>
        )}
      </div>

      {/* Move List */}
      <div className="move-list">
        {sortedMoves.map((move, index) => {
          const isSelected = selectedMoveIndex === index;
          const isCapture = move.wasCapture;
          const playerName = getPlayerName(move.player);

          return (
            <div
              key={move.moveId}
              className={`move-item ${isCapture ? 'capture' : ''} ${
                isSelected ? 'selected' : ''
              }`}
              onClick={() => handleMoveClick(index)}
            >
              <div className="move-number">#{index + 1}</div>
              <div className="move-details">
                <div className="move-player">{playerName}</div>
                <div className="move-notation">
                  {formatMove(move)}
                  {isCapture && <span className="capture-indicator"> 💥</span>}
                </div>
              </div>
              <div className="move-time">{formatTime(move.timestamp)}</div>
            </div>
          );
        })}
      </div>

      {/* Stats Summary */}
      <div className="move-stats">
        <div className="stat-item">
          <span className="stat-label">Total Moves:</span>
          <span className="stat-value">{sortedMoves.length}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Captures:</span>
          <span className="stat-value">
            {sortedMoves.filter((m) => m.wasCapture).length}
          </span>
        </div>
      </div>
    </div>
  );
}
