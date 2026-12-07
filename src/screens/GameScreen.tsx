import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PENALTY_MS, formatTime, matchCount } from '../../shared/game.ts';
import { Board, MiniBoard, PatternGrid, type ControlMode } from '../components/Board.tsx';
import { ControlToggle } from '../components/ControlToggle.tsx';
import { CloseIcon } from '../components/Icons.tsx';
import { RollOverlay } from '../components/RollOverlay.tsx';
import { SoundToggle } from '../components/SoundToggle.tsx';
import { sfx } from '../sound.ts';
import { useNow } from '../hooks/useNow.ts';
import type { GameView } from '../types.ts';

export interface OpponentView {
  name: string;
  board: number[];
  finishedTime: number | null;
}

interface Props {
  game: GameView;
  /** "Ván 1 · BO3" or "Luyện tập". */
  title: string;
  /** Score line, e.g. "Bạn 1 – 0 Minh". */
  subtitle?: string;
  opponent?: OpponentView;
  controlMode: ControlMode;
  onControlModeChange: (mode: ControlMode) => void;
  /** Shown over the board after DONE (waiting, round result…). */
  overlay?: ReactNode;
  onMove: (pos: number) => void;
  onDone: () => void;
  onLeave: () => void;
}

/** The clock: real time since the round started, plus penalties; frozen once finished. */
function displayTime(game: GameView, now: number): number {
  if (game.finishedTime !== null) return game.finishedTime;
  if (game.startedAt === null) return 0;
  const end = game.phase === 'playing' ? now : (game.endedAt ?? now);
  return end - game.startedAt + game.wrong * PENALTY_MS;
}

export function GameScreen(props: Props) {
  const { game, title, subtitle, opponent, controlMode, onControlModeChange, overlay, onMove, onDone, onLeave } = props;
  const now = useNow(game.phase === 'playing' ? 100 : null);
  const [flash, setFlash] = useState(false);

  // Sound for each of the player's own slides (the move count only goes up for accepted moves).
  const lastMoves = useRef(game.moves);
  useEffect(() => {
    if (game.moves > lastMoves.current) sfx.slide();
    lastMoves.current = game.moves;
  }, [game.moves]);

  useEffect(() => {
    if (game.finishedTime !== null) sfx.win();
  }, [game.finishedTime]);

  useEffect(() => {
    if (game.flashKey === 0) return;
    setFlash(true);
    sfx.wrong();
    navigator.vibrate?.(120);
    const t = setTimeout(() => setFlash(false), 1800);
    return () => clearTimeout(t);
  }, [game.flashKey]);

  const penalty = game.wrong * (PENALTY_MS / 1000);

  return (
    <main className="screen game">
      <div className="game-bar">
        <button className="icon-btn" aria-label="Rời trận" onClick={onLeave}>
          <CloseIcon />
        </button>
        <div className="game-title grow">
          <div className="small muted ellipsis">{title}</div>
          {subtitle && <div className="small score-line ellipsis">{subtitle}</div>}
        </div>
        <ControlToggle mode={controlMode} onChange={onControlModeChange} compact />
        <SoundToggle />
      </div>

      <div className="hud">
        <section className="card hud-pattern" aria-label="Mẫu cần xếp">
          <div className="eyebrow">Mẫu</div>
          <PatternGrid pattern={game.pattern} />
        </section>

        <div className="hud-time grow">
          <div className="timer" aria-label="Thời gian">
            {formatTime(displayTime(game, now))}
          </div>
          {penalty > 0 && <div className="penalty small">+{penalty}s phạt</div>}
          <div className="small muted">{game.moves} nước</div>
        </div>

        {opponent && (
          <aside className="opp-card" aria-label={`Bàn của ${opponent.name}`}>
            <div className="opp-name">
              <span className="dot" />
              <span className="ellipsis">{opponent.name}</span>
            </div>
            <MiniBoard board={opponent.board} />
            <div className="tiny muted">
              {opponent.finishedTime !== null ? (
                <span className="status-ready">Xong {formatTime(opponent.finishedTime)}</span>
              ) : (
                <>
                  Khớp <b className="text">{matchCount(opponent.board, game.pattern)}/9</b>
                </>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Takes the free height between the header and DONE and centres the board in it. */}
      <div className="board-stage">
        <div className="board-wrap">
          <Board board={game.board} mode={controlMode} onMove={onMove} />
          {flash && (
            <div className="toast" role="alert">
              Chưa khớp! +{PENALTY_MS / 1000} giây
            </div>
          )}
        </div>
      </div>

      <button className="btn btn-primary btn-done" disabled={game.phase !== 'playing'} onClick={onDone}>
        XONG
      </button>

      {game.phase === 'rolling' && <RollOverlay key={game.round} pattern={game.pattern} label={title} />}
      {overlay}
    </main>
  );
}
