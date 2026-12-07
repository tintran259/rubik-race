import type { Server, Socket } from 'socket.io';
import { PENALTY_MS, ROLL_MS, isSolved, randomPattern, shuffleBoard, slide } from '../shared/game.ts';
import type {
  BestOf,
  ClientToServerEvents,
  MatchEnd,
  Phase,
  RoomState,
  RoundResult,
  ServerToClientEvents,
} from '../shared/protocol.ts';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents>;

/** Pause after the deciding round, before the result screen. */
const SUMMARY_MS = 2500;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface Player {
  socket: Sock;
  id: string;
  name: string;
  ready: boolean;
  wins: number;
  board: number[];
  moves: number;
  wrong: number;
  /** Time including penalties, set when this player's DONE was correct. */
  finishedTime: number | null;
  totalMoves: number;
  totalWrong: number;
}

const cleanName = (name: unknown): string => {
  const n = typeof name === 'string' ? name.trim().slice(0, 16) : '';
  return n || 'Người chơi';
};

/**
 * One match between two players. The server holds the real boards: clients send moves,
 * the server checks each one and decides who finished first.
 */
export class Room {
  bestOf: BestOf = 3;
  phase: Phase = 'lobby';
  round = 0;
  players: Player[] = [];
  private pattern: number[] = [];
  private startedAt = 0;
  private rounds: RoundResult[] = [];
  /** Set when the last round decided the match: no next round, the result screen follows. */
  private matchDecided = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private checkTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private io: IO,
    readonly code: string,
    readonly quick: boolean,
    private onEmpty: (room: Room) => void,
  ) {}

  get isFull(): boolean {
    return this.players.length >= 2;
  }

  has(id: string): boolean {
    return this.players.some((p) => p.id === id);
  }

  private find(id: string) {
    return this.players.find((p) => p.id === id);
  }

  private other(id: string) {
    return this.players.find((p) => p.id !== id);
  }

  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  private clearTimers() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    if (this.checkTimer) clearTimeout(this.checkTimer);
    this.checkTimer = null;
  }

  state(): RoomState {
    return {
      code: this.code,
      bestOf: this.bestOf,
      phase: this.phase,
      round: this.round,
      quick: this.quick,
      players: this.players.map((p, i) => ({
        id: p.id,
        name: p.name,
        ready: p.ready,
        wins: p.wins,
        isHost: i === 0,
      })),
    };
  }

  private broadcast() {
    this.io.to(this.code).emit('room:state', this.state());
  }

  add(socket: Sock, name: unknown) {
    this.players.push({
      socket,
      id: socket.id,
      name: cleanName(name),
      ready: false,
      wins: 0,
      board: [],
      moves: 0,
      wrong: 0,
      finishedTime: null,
      totalMoves: 0,
      totalWrong: 0,
    });
    socket.join(this.code);
    this.broadcast();
    if (this.quick && this.isFull) {
      this.players.forEach((p) => (p.ready = true));
      this.startMatch();
    }
  }

  remove(id: string) {
    const player = this.find(id);
    if (!player) return;
    player.socket.leave(this.code);
    this.players = this.players.filter((p) => p.id !== id);
    if (this.players.length === 0) {
      this.clearTimers();
      this.onEmpty(this);
      return;
    }
    const remaining = this.players[0];
    if (this.phase === 'rolling' || this.phase === 'playing' || this.phase === 'roundEnd') {
      this.endMatch(remaining.id, 'left');
    } else {
      remaining.ready = false;
      this.broadcast();
    }
  }

  setBestOf(id: string, bestOf: unknown) {
    if (this.phase !== 'lobby' || this.players[0]?.id !== id) return;
    if (bestOf !== 1 && bestOf !== 3 && bestOf !== 5) return;
    this.bestOf = bestOf;
    this.broadcast();
  }

  setReady(id: string, ready: unknown) {
    const p = this.find(id);
    if (!p || this.phase !== 'lobby') return;
    p.ready = ready === true;
    this.broadcast();
    if (this.isFull && this.players.every((pl) => pl.ready)) this.startMatch();
  }

  private startMatch() {
    this.clearTimers();
    this.rounds = [];
    this.round = 0;
    for (const p of this.players) {
      p.wins = 0;
      p.totalMoves = 0;
      p.totalWrong = 0;
    }
    this.nextRound();
  }

  /** Between rounds, a player taps "Bắt đầu ván n+1". The round starts once both have. */
  readyNext(id: string) {
    const p = this.find(id);
    if (!p || this.phase !== 'roundEnd' || this.matchDecided) return;
    p.ready = true;
    this.broadcast();
    if (this.isFull && this.players.every((pl) => pl.ready)) this.nextRound();
  }

  private nextRound() {
    this.matchDecided = false;
    this.round++;
    this.pattern = randomPattern();
    const board = shuffleBoard(this.pattern);
    for (const p of this.players) {
      p.board = board.slice();
      p.moves = 0;
      p.wrong = 0;
      p.finishedTime = null;
    }
    this.phase = 'rolling';
    this.io.to(this.code).emit('round:start', {
      round: this.round,
      pattern: this.pattern,
      board,
      rollMs: ROLL_MS,
    });
    this.broadcast();
    this.later(ROLL_MS, () => {
      this.phase = 'playing';
      this.startedAt = Date.now();
      this.io.to(this.code).emit('round:go');
      this.broadcast();
    });
  }

  move(id: string, pos: unknown) {
    const p = this.find(id);
    if (!p || this.phase !== 'playing' || p.finishedTime !== null) return;
    const next = slide(p.board, Number(pos));
    if (!next) {
      p.socket.emit('board:sync', { board: p.board });
      return;
    }
    p.board = next;
    p.moves++;
    this.other(id)?.socket.emit('opponent:board', { board: next, moves: p.moves });
  }

  done(id: string) {
    const p = this.find(id);
    if (!p || this.phase !== 'playing' || p.finishedTime !== null) return;
    if (isSolved(p.board, this.pattern)) {
      p.finishedTime = Date.now() - this.startedAt + p.wrong * PENALTY_MS;
      this.io.to(this.code).emit('player:finished', { id, time: p.finishedTime });
    } else {
      p.wrong++;
      p.socket.emit('done:wrong', { wrong: p.wrong });
      this.other(id)?.socket.emit('opponent:wrong', { wrong: p.wrong });
    }
    this.checkRoundEnd();
  }

  /**
   * The first correct DONE does not always win: with time penalties, a player still sliding
   * can finish later in real time yet with a lower total. The round ends once nobody still
   * playing can beat the best finished time.
   */
  private checkRoundEnd() {
    if (this.checkTimer) clearTimeout(this.checkTimer);
    this.checkTimer = null;
    if (this.phase !== 'playing') return;
    const finished = this.players.filter((p) => p.finishedTime !== null);
    if (finished.length === 0) return;
    const best = Math.min(...finished.map((p) => p.finishedTime as number));
    const elapsed = Date.now() - this.startedAt;
    let wait = 0;
    for (const p of this.players) {
      if (p.finishedTime !== null) continue;
      const soonest = elapsed + p.wrong * PENALTY_MS;
      if (soonest < best) wait = Math.max(wait, best - soonest);
    }
    if (wait === 0) this.endRound();
    else this.checkTimer = setTimeout(() => this.checkRoundEnd(), wait + 20);
  }

  private endRound() {
    const ranked = this.players
      .filter((p) => p.finishedTime !== null)
      .sort((a, b) => (a.finishedTime as number) - (b.finishedTime as number));
    const winner = ranked[0] ?? null;
    if (winner) winner.wins++;
    const result: RoundResult = {
      round: this.round,
      winnerId: winner?.id ?? null,
      times: Object.fromEntries(this.players.map((p) => [p.id, p.finishedTime])),
      wrong: Object.fromEntries(this.players.map((p) => [p.id, p.wrong])),
    };
    this.rounds.push(result);
    for (const p of this.players) {
      p.totalMoves += p.moves;
      p.totalWrong += p.wrong;
    }
    const matchOver = !!winner && winner.wins >= Math.ceil(this.bestOf / 2);
    this.matchDecided = matchOver;
    this.phase = 'roundEnd';
    for (const p of this.players) p.ready = false;
    this.io.to(this.code).emit('round:end', { ...result, matchOver, nextInMs: matchOver ? SUMMARY_MS : 0 });
    this.broadcast();
    if (matchOver && winner) this.later(SUMMARY_MS, () => this.endMatch(winner.id, 'won'));
  }

  private endMatch(winnerId: string | null, reason: MatchEnd['reason']) {
    this.clearTimers();
    this.phase = 'matchEnd';
    const stats: MatchEnd['stats'] = {};
    const names: MatchEnd['names'] = {};
    for (const p of this.players) {
      // A match cut short still counts the moves of the round in progress.
      const inProgress = reason === 'left' ? p.moves : 0;
      stats[p.id] = { moves: p.totalMoves + inProgress, wrong: p.totalWrong };
      names[p.id] = p.name;
      p.ready = false;
    }
    this.io.to(this.code).emit('match:end', { winnerId, reason, rounds: this.rounds, stats, names });
    this.broadcast();
  }

  rematch() {
    if (this.phase !== 'matchEnd') return;
    this.phase = 'lobby';
    this.round = 0;
    for (const p of this.players) {
      p.ready = false;
      p.wins = 0;
    }
    this.broadcast();
  }
}

/** Creates rooms, matches quick-play players and routes each socket's events to its room. */
export class RoomManager {
  private rooms = new Map<string, Room>();
  private bySocket = new Map<string, Room>();
  private quickWaiting: Room | null = null;

  constructor(private io: IO) {}

  private newCode(): string {
    let code = '';
    do {
      code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  private create(socket: Sock, name: unknown, quick: boolean): Room {
    this.leave(socket);
    const room = new Room(this.io, this.newCode(), quick, (r) => {
      this.rooms.delete(r.code);
      if (this.quickWaiting === r) this.quickWaiting = null;
    });
    this.rooms.set(room.code, room);
    this.bySocket.set(socket.id, room);
    room.add(socket, name);
    return room;
  }

  private join(socket: Sock, rawCode: unknown, name: unknown): string | null {
    const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
    const room = this.rooms.get(code);
    if (!room) return 'Không tìm thấy phòng với mã này.';
    if (room.has(socket.id)) return null;
    if (room.isFull) return 'Phòng đã đủ 2 người.';
    if (room.phase !== 'lobby') return 'Trận trong phòng này đang diễn ra.';
    this.leave(socket);
    this.bySocket.set(socket.id, room);
    room.add(socket, name);
    return null;
  }

  private leave(socket: Sock) {
    const room = this.bySocket.get(socket.id);
    if (!room) return;
    this.bySocket.delete(socket.id);
    room.remove(socket.id);
  }

  attach(socket: Sock) {
    const roomOf = () => this.bySocket.get(socket.id);

    socket.on('room:create', (p, ack) => {
      const room = this.create(socket, p?.name, false);
      ack?.({ ok: true, code: room.code });
    });

    socket.on('room:join', (p, ack) => {
      const error = this.join(socket, p?.code, p?.name);
      ack?.(error ? { ok: false, error } : { ok: true, code: String(p.code).trim().toUpperCase() });
    });

    socket.on('room:quick', (p, ack) => {
      const waiting = this.quickWaiting;
      if (waiting && waiting.has(socket.id)) {
        ack?.({ ok: true, code: waiting.code });
        return;
      }
      if (waiting && !waiting.isFull && waiting.phase === 'lobby') {
        this.quickWaiting = null;
        const error = this.join(socket, waiting.code, p?.name);
        if (!error) {
          ack?.({ ok: true, code: waiting.code });
          return;
        }
      }
      const room = this.create(socket, p?.name, true);
      this.quickWaiting = room;
      ack?.({ ok: true, code: room.code });
    });

    socket.on('room:leave', () => this.leave(socket));
    socket.on('room:settings', (p) => roomOf()?.setBestOf(socket.id, p?.bestOf));
    socket.on('player:ready', (p) => roomOf()?.setReady(socket.id, p?.ready));
    socket.on('game:move', (p) => roomOf()?.move(socket.id, p?.pos));
    socket.on('game:done', () => roomOf()?.done(socket.id));
    socket.on('round:next', () => roomOf()?.readyNext(socket.id));
    socket.on('match:rematch', () => roomOf()?.rematch());
    socket.on('disconnect', () => this.leave(socket));
  }
}
