import { useState, useEffect } from 'react';
import { Position, ValidMove } from '../types';

interface GameBoardProps {
  connection: any;
  gameId: number;
  pieces: any[];
  game: any;
  currentUserIdentity: string;
  isSpectator: boolean;
}

export function GameBoard({
  connection,
  gameId,
  pieces,
  game,
  currentUserIdentity,
  isSpectator,
}: GameBoardProps) {
  const [selectedPiece, setSelectedPiece] = useState<any | null>(null);
  const [validMoves, setValidMoves] = useState<ValidMove[]>([]);
  const [error, setError] = useState<string | null>(null);

  console.log('🎮 GameBoard render - pieces count:', pieces.length);

  const isMyTurn = game?.currentTurn?.toHexString() === currentUserIdentity;
  const canInteract = !isSpectator && isMyTurn;

  // Clear selection when turn changes
  useEffect(() => {
    setSelectedPiece(null);
    setValidMoves([]);
    setError(null);
  }, [game?.currentTurn]);

  const handleSquareClick = (row: number, col: number) => {
    console.log('🖱️ Square clicked:', row, col);
    console.log('isSpectator:', isSpectator, 'isMyTurn:', isMyTurn);

    if (isSpectator) {
      console.log('❌ Cannot click - spectator mode');
      return;
    }
    if (!isMyTurn) {
      console.log('❌ Cannot click - not your turn');
      return;
    }

    setError(null);

    // Check if clicking on a valid move destination
    if (selectedPiece) {
      console.log('Selected piece:', selectedPiece);
      console.log('Valid moves:', validMoves);
      const validMove = validMoves.find((m) => m.to.row === row && m.to.col === col);
      if (validMove) {
        // Make the move
        console.log('✅ Making move:', {
          from: [selectedPiece.row, selectedPiece.col],
          to: [row, col]
        });
        try {
          connection.reducers.makeMove(
            gameId,
            selectedPiece.row,
            selectedPiece.col,
            row,
            col
          );
          console.log('✓ Move reducer called');
          setSelectedPiece(null);
          setValidMoves([]);
        } catch (err: any) {
          console.error('❌ Move error:', err);
          setError(err.message || 'Failed to make move');
        }
        return;
      } else {
        console.log('❌ Not a valid move');
      }
    }

    // Check if clicking on own piece
    const piece = pieces.find(
      (p) => p.row === row && p.col === col && p.isActive
    );

    console.log('Piece at this square:', piece);
    if (piece) {
      console.log('Piece owner:', piece.owner.toHexString());
      console.log('Current user:', currentUserIdentity);
      console.log('Is my piece:', piece.owner.toHexString() === currentUserIdentity);
    }

    if (piece && piece.owner.toHexString() === currentUserIdentity) {
      const moves = calculateValidMoves(piece, pieces, game);
      console.log('✓ Selected my piece, valid moves:', moves);
      setSelectedPiece(piece);
      setValidMoves(moves);
    } else {
      console.log('Deselecting');
      setSelectedPiece(null);
      setValidMoves([]);
    }
  };

  const calculateValidMoves = (piece: any, allPieces: any[], gameState: any): ValidMove[] => {
    const moves: ValidMove[] = [];
    const directions = [
      [1, 1], [1, -1], [-1, 1], [-1, -1]
    ];

    // Check simple moves (1 square diagonal)
    for (const [dr, dc] of directions) {
      // For normal pieces, only forward moves
      if (piece.type?.tag === 'Normal') {
        const expectedDir = piece.color?.tag === 'Red' ? 1 : -1; // Red: 1, Black: -1
        if (dr !== expectedDir) continue;
      }

      const newRow = piece.row + dr;
      const newCol = piece.col + dc;

      if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
        const occupied = allPieces.some(
          (p) => p.row === newRow && p.col === newCol && p.isActive
        );
        if (!occupied) {
          moves.push({ to: { row: newRow, col: newCol }, isCapture: false });
        }
      }
    }

    // Check capture moves (2 squares diagonal)
    for (const [dr, dc] of directions) {
      // For normal pieces, only forward captures
      if (piece.type?.tag === 'Normal') {
        const expectedDir = piece.color?.tag === 'Red' ? 1 : -1;
        if (Math.sign(dr * 2) !== expectedDir) continue;
      }

      const newRow = piece.row + dr * 2;
      const newCol = piece.col + dc * 2;
      const midRow = piece.row + dr;
      const midCol = piece.col + dc;

      if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
        const destOccupied = allPieces.some(
          (p) => p.row === newRow && p.col === newCol && p.isActive
        );

        const enemyPiece = allPieces.find(
          (p) =>
            p.row === midRow &&
            p.col === midCol &&
            p.isActive &&
            p.owner.toHexString() !== piece.owner.toHexString()
        );

        if (!destOccupied && enemyPiece) {
          moves.push({ to: { row: newRow, col: newCol }, isCapture: true });
        }
      }
    }

    // If forced jumps is enabled and there are captures, only return captures
    if (gameState.forcedJumps) {
      const captures = moves.filter((m) => m.isCapture);
      if (captures.length > 0) {
        return captures;
      }
    }

    return moves;
  };

  const renderBoard = () => {
    const squares = [];

    for (let row = 7; row >= 0; row--) { // Render from top (row 7) to bottom (row 0)
      for (let col = 0; col < 8; col++) {
        const isLight = (row + col) % 2 === 0;
        const piece = pieces.find((p) => p.row === row && p.col === col && p.isActive);

        const isSelected = selectedPiece?.row === row && selectedPiece?.col === col;
        const isValidMove = validMoves.some((m) => m.to.row === row && m.to.col === col);
        const isSelectable =
          canInteract &&
          piece &&
          piece.owner.toHexString() === currentUserIdentity;

        squares.push(
          <div
            key={`${row}-${col}`}
            className={`square ${isLight ? 'light' : 'dark'} ${
              isSelected ? 'selected' : ''
            } ${isValidMove ? 'valid-move' : ''} ${isSelectable ? 'selectable' : ''}`}
            onClick={() => handleSquareClick(row, col)}
          >
            {piece && <Piece piece={piece} />}
          </div>
        );
      }
    }

    return squares;
  };

  return (
    <div className="board-container">
      {error && <div className="error-message">{error}</div>}

      <div className="turn-indicator">
        {game?.winner ? (
          <span>Game Over!</span>
        ) : isSpectator ? (
          <span>Spectating</span>
        ) : isMyTurn ? (
          <span>Your Turn</span>
        ) : (
          <span>Opponent's Turn</span>
        )}
      </div>

      <div className="game-board">{renderBoard()}</div>
    </div>
  );
}

interface PieceProps {
  piece: any;
}

function Piece({ piece }: PieceProps) {
  const isKing = piece.type?.tag === 'King';
  const colorClass = piece.color?.tag === 'Red' ? 'red' : 'black';

  return (
    <div className={`piece ${colorClass} ${isKing ? 'king' : ''}`}>
      {/* King crown is added via CSS ::before */}
    </div>
  );
}
