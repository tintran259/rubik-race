import { useMemo, useRef, type PointerEvent } from 'react';
import { CELLS, EMPTY, SIZE } from '../../shared/game.ts';
import { tileColor } from '../colors.ts';

export type ControlMode = 'swipe' | 'tap';

/** Distance a finger must travel before a touch counts as a swipe. */
const SWIPE_MIN_PX = 16;

/** Where each tile id sits on the board. */
function positionsOf(board: readonly number[]): number[] {
  const pos: number[] = [];
  board.forEach((id, i) => {
    if (id >= 0) pos[id] = i;
  });
  return pos;
}

/**
 * Whether swiping the tile at `pos` in direction (dx, dy) pushes it toward the gap,
 * i.e. the tile is in the gap's row or column and the swipe points at the gap.
 */
function swipeMoves(board: readonly number[], pos: number, dx: number, dy: number): boolean {
  const gap = board.indexOf(EMPTY);
  const r = Math.floor(pos / SIZE);
  const c = pos % SIZE;
  const gr = Math.floor(gap / SIZE);
  const gc = gap % SIZE;
  if (Math.abs(dx) >= Math.abs(dy)) return r === gr && (dx > 0 ? gc > c : gc < c);
  return c === gc && (dy > 0 ? gr > r : gr < r);
}

const SLOTS = Array.from({ length: CELLS }, (_, i) => i);

interface BoardProps {
  board: number[];
  mode: ControlMode;
  onMove: (pos: number) => void;
}

/**
 * The player's 5×5 board. Tiles are keyed by their id and placed with a transform,
 * so when a tile changes cell the CSS transition slides it there smoothly.
 *
 * Swipe mode: put a finger on a tile in the gap's row or column and swipe toward the gap;
 * that tile and every tile between it and the gap slide. Tap mode: tap the tile instead.
 * Keyboard (Enter/Space on a tile) works in both modes.
 */
export function Board({ board, mode, onMove }: BoardProps) {
  const positions = useMemo(() => positionsOf(board), [board]);
  const boardRef = useRef(board);
  boardRef.current = board;
  const gesture = useRef<{ id: number; x: number; y: number; pos: number; fired: boolean } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (mode !== 'swipe') return;
    const tile = (e.target as HTMLElement).closest<HTMLElement>('[data-pos]');
    if (!tile) return;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, pos: Number(tile.dataset.pos), fired: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.fired || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;
    // Act as soon as the finger has moved far enough, not on release: it feels instant.
    g.fired = true;
    if (swipeMoves(boardRef.current, g.pos, dx, dy)) onMove(g.pos);
  };

  const endGesture = () => {
    gesture.current = null;
  };

  return (
    <div
      className={`board${mode === 'swipe' ? ' swipe' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
    >
      <div className="board-inner">
        {SLOTS.map((i) => (
          <div key={i} className="slot" aria-hidden="true" />
        ))}
        {positions.map((pos, id) => {
          const r = Math.floor(pos / SIZE);
          const c = pos % SIZE;
          const color = tileColor(id);
          return (
            <button
              key={id}
              type="button"
              className="tile"
              data-pos={pos}
              aria-label={`Ô ${color.name}, hàng ${r + 1} cột ${c + 1}`}
              style={{
                background: color.hex,
                transform: `translate(calc(${c} * var(--step)), calc(${r} * var(--step)))`,
              }}
              // detail === 0: the click came from the keyboard, which works in either mode.
              onClick={(e) => {
                if (mode === 'tap' || e.detail === 0) onMove(pos);
              }}
            />
          );
        })}
        <div className="center-frame" aria-hidden="true" />
      </div>
    </div>
  );
}

/** The opponent's board, small, in the corner. */
export function MiniBoard({ board }: { board: number[] }) {
  const positions = useMemo(() => positionsOf(board), [board]);
  return (
    <div className="mini-board" aria-hidden="true">
      {positions.map((pos, id) => (
        <div
          key={id}
          className="mini-tile"
          style={{
            background: tileColor(id).hex,
            transform: `translate(calc(${pos % SIZE} * (var(--mini) + 1px)), calc(${Math.floor(pos / SIZE)} * (var(--mini) + 1px)))`,
          }}
        />
      ))}
      <div className="mini-frame" />
    </div>
  );
}

/** The 3×3 pattern. Its width comes from CSS unless `size` is given. */
export function PatternGrid({ pattern, size }: { pattern: number[]; size?: number }) {
  return (
    <div className="pattern-grid" style={size ? { width: size } : undefined} role="img" aria-label="Mẫu 3×3 cần xếp">
      {pattern.map((color, i) => (
        <div key={i} className="pattern-cell" style={{ background: tileColor(color * 4).hex }} />
      ))}
    </div>
  );
}
