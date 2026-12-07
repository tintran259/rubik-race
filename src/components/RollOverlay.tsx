import { useEffect, useState } from 'react';
import { COLOR_COUNT } from '../../shared/game.ts';
import { COLORS } from '../colors.ts';

const LOCK_START_MS = 1100;
const LOCK_STEP_MS = 160;
const GO_DELAY_MS = 300;

const randomColors = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * COLOR_COUNT));

/**
 * The dice-roll intro: the tray shakes while the dice flicker through colours, then each die
 * settles on the pattern one by one, then "BẮT ĐẦU!". The parent removes it when the round starts.
 */
export function RollOverlay({ pattern, label }: { pattern: number[]; label: string }) {
  const [cells, setCells] = useState(() => randomColors(pattern.length));
  const [locked, setLocked] = useState(0);
  const [go, setGo] = useState(false);

  useEffect(() => {
    const tick = setInterval(() => setCells(randomColors(pattern.length)), 90);
    const timers = pattern.map((_, i) => setTimeout(() => setLocked(i + 1), LOCK_START_MS + i * LOCK_STEP_MS));
    const allLocked = LOCK_START_MS + (pattern.length - 1) * LOCK_STEP_MS;
    timers.push(setTimeout(() => clearInterval(tick), allLocked));
    timers.push(setTimeout(() => setGo(true), allLocked + GO_DELAY_MS));
    return () => {
      clearInterval(tick);
      timers.forEach((t) => clearTimeout(t));
    };
  }, [pattern]);

  const shaking = locked < pattern.length;

  return (
    <div className="overlay roll-overlay" role="status" aria-live="polite">
      <div className="roll-heading">
        {go ? (
          <div className="go-text">BẮT ĐẦU!</div>
        ) : (
          <div>
            <div className="eyebrow">{label}</div>
            <div className="roll-title">Đang lắc hộp đề…</div>
          </div>
        )}
      </div>
      <div className={`tray${shaking ? ' shaking' : ''}`}>
        {pattern.map((color, i) => {
          const isLocked = i < locked;
          return (
            <div
              key={i}
              className={`die ${isLocked ? 'lock' : 'roll'}`}
              style={{ background: COLORS[isLocked ? color : cells[i]].hex }}
            />
          );
        })}
      </div>
      <div className="muted">Đồng hồ chạy khi đề bài hiện đủ</div>
    </div>
  );
}
