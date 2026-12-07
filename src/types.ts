export type GamePhase = 'rolling' | 'playing' | 'finished' | 'roundEnd';

/** What the game screen needs, whether the round is online or practice. */
export interface GameView {
  round: number;
  pattern: number[];
  board: number[];
  phase: GamePhase;
  /** Local time the round started (after the dice roll), or null while rolling. */
  startedAt: number | null;
  /** Local time the round ended, to freeze the clock of a player who did not finish. */
  endedAt: number | null;
  moves: number;
  wrong: number;
  /** Time including penalties once DONE was correct. */
  finishedTime: number | null;
  /** Goes up on each wrong DONE, to show the penalty toast. */
  flashKey: number;
}
