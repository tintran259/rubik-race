// End-to-end check of the realtime server with two bot players.
// Run: npx tsx scripts/smoke-test.ts
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import { CENTER, EMPTY, colorOf, slide } from '../shared/game.ts';
import type { ClientToServerEvents, MatchEnd, RoundEnd, RoundStart, ServerToClientEvents } from '../shared/protocol.ts';
import { RoomManager } from '../server/rooms.ts';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let failures = 0;
const check = (ok: boolean, label: string) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failures++;
};
const wait = <T>(c: Client, event: keyof ServerToClientEvents, ms = 8000) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), ms);
    c.once(event, ((data: T) => {
      clearTimeout(t);
      resolve(data);
    }) as never);
  });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A board whose centre matches the pattern (test-only shortcut instead of sliding there). */
function solvedFor(pattern: number[]): number[] {
  const pool = Array.from({ length: 24 }, (_, i) => i);
  const board = new Array<number>(25).fill(EMPTY);
  CENTER.forEach((pos, i) => {
    const idx = pool.findIndex((id) => colorOf(id) === pattern[i]);
    board[pos] = pool.splice(idx, 1)[0];
  });
  let k = 0;
  for (let pos = 0; pos < 25; pos++) {
    if ((CENTER as readonly number[]).includes(pos)) continue;
    board[pos] = k < pool.length ? pool[k++] : EMPTY;
  }
  return board;
}

const http = createServer();
const io = new Server<ClientToServerEvents, ServerToClientEvents>(http);
const manager = new RoomManager(io);
io.on('connection', (s) => manager.attach(s));
await new Promise<void>((r) => http.listen(0, r));
const url = `http://localhost:${(http.address() as AddressInfo).port}`;

const a: Client = connect(url, { transports: ['websocket'] });
const b: Client = connect(url, { transports: ['websocket'] });
await Promise.all([wait(a, 'connect' as never), wait(b, 'connect' as never)]);

// Room create / join
const created = await a.emitWithAck('room:create', { name: 'An' });
check(created.ok, 'host creates a room');
const code = created.ok ? created.code : '';
const bad = await b.emitWithAck('room:join', { code: 'ZZZZ', name: 'Bình' });
check(!bad.ok, 'joining an unknown code is refused');
const joined = await b.emitWithAck('room:join', { code: code.toLowerCase(), name: 'Bình' });
check(joined.ok, 'guest joins with the code (case-insensitive)');

a.emit('room:settings', { bestOf: 1 });
await sleep(100);

// Round start: same pattern and board for both
const startA = wait<RoundStart>(a, 'round:start');
const startB = wait<RoundStart>(b, 'round:start');
a.emit('player:ready', { ready: true });
b.emit('player:ready', { ready: true });
const [ra, rb] = await Promise.all([startA, startB]);
check(JSON.stringify(ra.board) === JSON.stringify(rb.board), 'both players get the same starting board');
check(JSON.stringify(ra.pattern) === JSON.stringify(rb.pattern), 'both players get the same pattern');

await Promise.all([wait(a, 'round:go'), wait(b, 'round:go')]);
check(true, 'round starts after the dice-roll intro');

// Moves: a legal move reaches the opponent, an illegal one is corrected
const empty = ra.board.indexOf(EMPTY);
const legal = empty % 5 > 0 ? empty - 1 : empty + 1;
const oppSees = wait<{ board: number[] }>(b, 'opponent:board');
a.emit('game:move', { pos: legal });
const seen = await oppSees;
check(JSON.stringify(seen.board) === JSON.stringify(slide(ra.board, legal)), 'opponent sees the move');
const afterMove = seen.board;
const newEmpty = afterMove.indexOf(EMPTY);
const illegal = [...Array(25).keys()].find((p) => p !== newEmpty && p % 5 !== newEmpty % 5 && Math.floor(p / 5) !== Math.floor(newEmpty / 5))!;
const sync = wait<{ board: number[] }>(a, 'board:sync');
a.emit('game:move', { pos: illegal });
check(JSON.stringify((await sync).board) === JSON.stringify(afterMove), 'illegal move is rejected with the real board');

// Wrong DONE: penalty for A, the opponent is told
const wrongA = wait<{ wrong: number }>(a, 'done:wrong');
const oppWrong = wait<{ wrong: number }>(b, 'opponent:wrong');
a.emit('game:done');
check((await wrongA).wrong === 1 && (await oppWrong).wrong === 1, 'wrong DONE gives a penalty and is shown to the opponent');

// Penalty race: A finishes first in real time but has +5s; B finishes 1s later with no penalty and must win.
const room = (manager as unknown as { rooms: Map<string, { players: { id: string; board: number[] }[] }> }).rooms.get(code)!;
for (const p of room.players) p.board = solvedFor(ra.pattern);
const roundEnd = wait<RoundEnd>(a, 'round:end', 10000);
const finishedA = wait<{ id: string; time: number }>(b, 'player:finished');
a.emit('game:done');
const fa = await finishedA;
check(fa.id === a.id && fa.time >= 5000, 'A finishes with the 5s penalty included');
await sleep(1000);
b.emit('game:done');
const end = await roundEnd;
check(end.winnerId === b.id, 'B wins: lower total time despite finishing later');
check(end.matchOver, 'BO1 match is over after one round');

const matchEnd = await wait<MatchEnd>(a, 'match:end');
check(matchEnd.winnerId === b.id && matchEnd.rounds.length === 1, 'match result is sent');

// Rematch as BO3: after round 1, round 2 waits until both players tap "Bắt đầu ván 2"
a.emit('match:rematch');
await sleep(100);
a.emit('room:settings', { bestOf: 3 });
await sleep(100);
const restart = wait<RoundStart>(a, 'round:start');
a.emit('player:ready', { ready: true });
b.emit('player:ready', { ready: true });
const r1 = await restart;
await wait(a, 'round:go');
for (const p of room.players) p.board = solvedFor(r1.pattern);
const r1End = wait<RoundEnd>(a, 'round:end', 10000);
a.emit('game:done');
b.emit('game:done');
const e1 = await r1End;
check(!e1.matchOver && e1.nextInMs === 0, 'BO3 round 1 ends without deciding the match');

/** True if `event` does not arrive within `ms`. */
const silent = (c: Client, event: keyof ServerToClientEvents, ms: number) =>
  wait(c, event, ms).then(
    () => false,
    () => true,
  );
check(await silent(a, 'round:start', 1500), 'round 2 does not start by itself');
a.emit('round:next');
check(await silent(a, 'round:start', 800), 'round 2 waits while only one player is ready');
const r2 = wait<RoundStart>(a, 'round:start');
b.emit('round:next');
check((await r2).round === 2, 'round 2 starts once both players tap start');

// A player leaves mid-round
const leftEnd = wait<MatchEnd>(a, 'match:end');
b.disconnect();
const le = await leftEnd;
check(le.reason === 'left' && le.winnerId === a.id, 'opponent leaving mid-match gives the win to the one who stayed');

a.disconnect();
io.close();
console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
