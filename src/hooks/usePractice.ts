import { useCallback, useEffect, useRef, useState } from 'react';
import { PENALTY_MS, ROLL_MS, isSolved, randomPattern, shuffleBoard, slide } from '../../shared/game.ts';
import type { GameView } from '../types.ts';

/** A solo round played entirely in the browser, with the same rules as online. */
export function usePractice() {
  const [game, setGameState] = useState<GameView | null>(null);
  const gameRef = useRef<GameView | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const setGame = useCallback((next: GameView | null) => {
    gameRef.current = next;
    setGameState(next);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    clearTimeout(timer.current);
    const pattern = randomPattern();
    setGame({
      round: (gameRef.current?.round ?? 0) + 1,
      pattern,
      board: shuffleBoard(pattern),
      phase: 'rolling',
      startedAt: null,
      endedAt: null,
      moves: 0,
      wrong: 0,
      finishedTime: null,
      flashKey: 0,
    });
    timer.current = setTimeout(() => {
      const g = gameRef.current;
      if (g) setGame({ ...g, phase: 'playing', startedAt: Date.now() });
    }, ROLL_MS);
  };

  const stop = () => {
    clearTimeout(timer.current);
    setGame(null);
  };

  const move = (pos: number) => {
    const g = gameRef.current;
    if (!g || g.phase !== 'playing') return;
    const next = slide(g.board, pos);
    if (next) setGame({ ...g, board: next, moves: g.moves + 1 });
  };

  const done = () => {
    const g = gameRef.current;
    if (!g || g.phase !== 'playing' || g.startedAt === null) return;
    if (isSolved(g.board, g.pattern)) {
      const now = Date.now();
      setGame({ ...g, phase: 'roundEnd', endedAt: now, finishedTime: now - g.startedAt + g.wrong * PENALTY_MS });
    } else {
      setGame({ ...g, wrong: g.wrong + 1, flashKey: g.flashKey + 1 });
    }
  };

  return { game, start, stop, move, done };
}
