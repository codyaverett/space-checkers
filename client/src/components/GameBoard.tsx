import { useState, useEffect, useRef } from 'react';
import { Position, ValidMove } from '../types';

interface GameBoardProps {
  connection: any;
  gameId: number;
  pieces: any[];
  game: any;
  currentUserIdentity: string;
  isSpectator: boolean;
}

interface DragState {
  piece: any;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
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
  const [dragState, setDragState] = useState<DragState | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  console.log('🎮 GameBoard render - pieces count:', pieces.length);

  const isMyTurn = game?.currentTurn?.toHexString() === currentUserIdentity;
  const canInteract = !isSpectator && isMyTurn;

  // Clear selection when turn changes
  useEffect(() => {
    setSelectedPiece(null);
    setValidMoves([]);
    setError(null);
    setDragState(null);
  }, [game?.currentTurn]);

  // Get square position from touch coordinates
  const getSquareFromTouch = (clientX: number, clientY: number): { row: number; col: number } | null => {
    if (!boardRef.current) return null;

    const rect = boardRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const squareWidth = rect.width / 8;
    const squareHeight = rect.height / 8;

    const col = Math.floor(x / squareWidth);
    const row = 7 - Math.floor(y / squareHeight); // Invert because board renders top-to-bottom

    if (row >= 0 && row < 8 && col >= 0 && col < 8) {
      return { row, col };
    }

    return null;
  };

  // Touch handlers for drag-and-drop
  const handleTouchStart = (e: React.TouchEvent, piece: any) => {
    if (!canInteract || piece.owner.toHexString() !== currentUserIdentity) return;

    e.preventDefault();
    const touch = e.touches[0];

    const moves = calculateValidMoves(piece, pieces, game);
    console.log('👆 Touch start - piece:', piece, 'valid moves:', moves);

    setDragState({
      piece,
      startX: touch.clientX,
      startY: touch.clientY,
      currentX: touch.clientX,
      currentY: touch.clientY,
      isDragging: false,
    });

    setSelectedPiece(piece);
    setValidMoves(moves);
    setError(null);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!dragState) return;

    e.preventDefault();
    const touch = e.touches[0];

    // Calculate distance from start to determine if this is a drag
    const dx = Math.abs(touch.clientX - dragState.startX);
    const dy = Math.abs(touch.clientY - dragState.startY);
    const distance = Math.sqrt(dx * dx + dy * dy);

    setDragState({
      ...dragState,
      currentX: touch.clientX,
      currentY: touch.clientY,
      isDragging: distance > 10, // Threshold for drag vs tap
    });
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!dragState) return;

    e.preventDefault();

    // If this was a drag operation, try to drop
    if (dragState.isDragging) {
      const touch = e.changedTouches[0];
      const targetSquare = getSquareFromTouch(touch.clientX, touch.clientY);

      console.log('👆 Touch end (drag) - target:', targetSquare);

      if (targetSquare) {
        const validMove = validMoves.find(
          (m) => m.to.row === targetSquare.row && m.to.col === targetSquare.col
        );

        if (validMove) {
          // Make the move
          console.log('✅ Making move (drag):', {
            from: [dragState.piece.row, dragState.piece.col],
            to: [targetSquare.row, targetSquare.col],
          });

          try {
            connection.reducers.makeMove(
              gameId,
              dragState.piece.row,
              dragState.piece.col,
              targetSquare.row,
              targetSquare.col
            );
            console.log('✓ Move reducer called');
            setSelectedPiece(null);
            setValidMoves([]);
          } catch (err: any) {
            console.error('❌ Move error:', err);
            setError(err.message || 'Failed to make move');
          }
        }
      }
    }
    // If it was a tap (not drag), leave piece selected for tap-to-move

    setDragState(null);
  };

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
            {piece && (
              <Piece
                piece={piece}
                onTouchStart={(e) => handleTouchStart(e, piece)}
                canInteract={canInteract && piece.owner.toHexString() === currentUserIdentity}
                isDragging={dragState?.piece === piece && dragState.isDragging}
              />
            )}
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

      <div
        ref={boardRef}
        className="game-board"
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {renderBoard()}
      </div>

      {/* Dragged piece visual feedback */}
      {dragState && dragState.isDragging && (
        <div
          className="dragged-piece"
          style={{
            position: 'fixed',
            left: dragState.currentX,
            top: dragState.currentY,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 1000,
            opacity: 0.8,
          }}
        >
          <Piece piece={dragState.piece} />
        </div>
      )}
    </div>
  );
}

interface PieceProps {
  piece: any;
  onTouchStart?: (e: React.TouchEvent) => void;
  canInteract?: boolean;
  isDragging?: boolean;
}

function Piece({ piece, onTouchStart, canInteract = false, isDragging = false }: PieceProps) {
  const isKing = piece.type?.tag === 'King';
  const colorClass = piece.color?.tag === 'Red' ? 'red' : 'black';

  return (
    <div
      className={`piece ${colorClass} ${isKing ? 'king' : ''} ${canInteract ? '' : 'disabled'} ${
        isDragging ? 'dragging' : ''
      }`}
      onTouchStart={canInteract ? onTouchStart : undefined}
      style={{
        opacity: isDragging ? 0.3 : 1,
      }}
    >
      {/* King crown is added via CSS ::before */}
    </div>
  );
}
