// Realtime messages between client and server (Socket.IO event names and payloads).

export type Phase = 'lobby' | 'rolling' | 'playing' | 'roundEnd' | 'matchEnd';
export type BestOf = 1 | 3 | 5;

export interface PublicPlayer {
  id: string;
  name: string;
  /** In the lobby: ready to start the match. Between rounds: ready for the next round. */
  ready: boolean;
  wins: number;
  isHost: boolean;
}

export interface RoomState {
  code: string;
  bestOf: BestOf;
  phase: Phase;
  round: number;
  /** Created by "quick match": starts as soon as a second player arrives. */
  quick: boolean;
  players: PublicPlayer[];
}

export interface RoundStart {
  round: number;
  pattern: number[];
  /** Both players get the same starting board. */
  board: number[];
  rollMs: number;
}

export interface RoundResult {
  round: number;
  winnerId: string | null;
  /** Finishing time including penalties, or null when the player did not finish. */
  times: Record<string, number | null>;
  wrong: Record<string, number>;
}

export interface RoundEnd extends RoundResult {
  /** The match is decided: the result screen follows after `nextInMs`. */
  matchOver: boolean;
  /** Time until the result screen when `matchOver`; 0 otherwise (the players start the next round). */
  nextInMs: number;
}

export interface MatchEnd {
  winnerId: string | null;
  reason: 'won' | 'left';
  rounds: RoundResult[];
  stats: Record<string, { moves: number; wrong: number }>;
  names: Record<string, string>;
}

export type RoomAck = (res: { ok: true; code: string } | { ok: false; error: string }) => void;

export interface ClientToServerEvents {
  'room:create': (p: { name: string }, ack: RoomAck) => void;
  'room:join': (p: { code: string; name: string }, ack: RoomAck) => void;
  'room:quick': (p: { name: string }, ack: RoomAck) => void;
  'room:leave': () => void;
  'room:settings': (p: { bestOf: BestOf }) => void;
  'player:ready': (p: { ready: boolean }) => void;
  'game:move': (p: { pos: number }) => void;
  'game:done': () => void;
  /** After a round: this player is ready for the next one. It starts when both are. */
  'round:next': () => void;
  'match:rematch': () => void;
}

export interface ServerToClientEvents {
  'room:state': (s: RoomState) => void;
  'round:start': (r: RoundStart) => void;
  'round:go': () => void;
  /** Sent when the server rejected a move: the client must take this board. */
  'board:sync': (p: { board: number[] }) => void;
  'opponent:board': (p: { board: number[]; moves: number }) => void;
  'done:wrong': (p: { wrong: number }) => void;
  'opponent:wrong': (p: { wrong: number }) => void;
  'player:finished': (p: { id: string; time: number }) => void;
  'round:end': (r: RoundEnd) => void;
  'match:end': (m: MatchEnd) => void;
}
