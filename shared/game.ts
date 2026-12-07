// Game rules shared by the server (the referee) and the client (for instant feedback).
//
// A board is 25 cells (5×5, row by row). Each cell holds a tile id 0..23 or EMPTY.
// Tile ids are stable so the client can animate a tile moving; its colour is id / 4,
// giving 6 colours × 4 tiles. A pattern is 9 colours for the 3×3 centre of the board.

export const SIZE = 5;
export const CELLS = SIZE * SIZE;
export const COLOR_COUNT = 6;
export const TILES_PER_COLOR = 4;
export const EMPTY = -1;

/** Board positions of the 3×3 centre, in pattern order. */
export const CENTER = [6, 7, 8, 11, 12, 13, 16, 17, 18] as const;

/** Time added for each wrong DONE. */
export const PENALTY_MS = 5000;
/** How long the dice-roll intro lasts before the round starts. */
export const ROLL_MS = 3400;

export const colorOf = (id: number): number => (id < 0 ? -1 : Math.floor(id / TILES_PER_COLOR));

/**
 * Slide the tile at `pos` (and every tile between it and the gap) into the empty cell.
 * Returns the new board, or null when `pos` is not in the same row or column as the gap.
 */
export function slide(board: readonly number[], pos: number): number[] | null {
  if (!Number.isInteger(pos) || pos < 0 || pos >= CELLS) return null;
  const empty = board.indexOf(EMPTY);
  if (pos === empty) return null;
  const er = Math.floor(empty / SIZE);
  const ec = empty % SIZE;
  const r = Math.floor(pos / SIZE);
  const c = pos % SIZE;
  let step: number;
  if (r === er) step = c < ec ? -1 : 1;
  else if (c === ec) step = r < er ? -SIZE : SIZE;
  else return null;
  const next = board.slice();
  for (let k = empty; k !== pos; k += step) next[k] = next[k + step];
  next[pos] = EMPTY;
  return next;
}

/** A random 3×3 pattern that the board can always produce (no colour more than 4 times). */
export function randomPattern(rng: () => number = Math.random): number[] {
  const counts = new Array<number>(COLOR_COUNT).fill(0);
  const pattern: number[] = [];
  while (pattern.length < CENTER.length) {
    const color = Math.floor(rng() * COLOR_COUNT);
    if (counts[color] < TILES_PER_COLOR) {
      counts[color]++;
      pattern.push(color);
    }
  }
  return pattern;
}

export const matchCount = (board: readonly number[], pattern: readonly number[]): number =>
  CENTER.filter((pos, i) => colorOf(board[pos]) === pattern[i]).length;

export const isSolved = (board: readonly number[], pattern: readonly number[]): boolean =>
  matchCount(board, pattern) === CENTER.length;

/**
 * A random starting board. Any arrangement is reachable by sliding, because tiles of the same
 * colour are interchangeable, so a plain shuffle is fair. It never starts already solved.
 */
export function shuffleBoard(pattern: readonly number[], rng: () => number = Math.random): number[] {
  const board = Array.from({ length: CELLS - 1 }, (_, i) => i);
  board.push(EMPTY);
  do {
    for (let i = board.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [board[i], board[j]] = [board[j], board[i]];
    }
  } while (matchCount(board, pattern) > 3);
  return board;
}

/** mm:ss, or mm:ss.t with tenths. */
export function formatTime(ms: number, tenths = false): string {
  const safe = Math.max(0, ms);
  const total = Math.floor(safe / 1000);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return tenths ? `${mm}:${ss}.${Math.floor((safe % 1000) / 100)}` : `${mm}:${ss}`;
}
