// Type definitions for the checkers game
// These will be supplemented by generated SpacetimeDB bindings

export interface ConnectionState {
  connected: boolean;
  identity: string | null;
}

export interface GameSettings {
  forcedJumps: boolean;
  multiJump: boolean;
}

export interface Position {
  row: number;
  col: number;
}

export interface ValidMove {
  to: Position;
  isCapture: boolean;
}
