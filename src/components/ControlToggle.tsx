import type { ControlMode } from './Board.tsx';

const OPTIONS: { mode: ControlMode; label: string }[] = [
  { mode: 'swipe', label: 'Vuốt' },
  { mode: 'tap', label: 'Chạm' },
];

/** Switch between swiping and tapping tiles. */
export function ControlToggle({
  mode,
  onChange,
  compact = false,
}: {
  mode: ControlMode;
  onChange: (mode: ControlMode) => void;
  compact?: boolean;
}) {
  return (
    <div className={`seg${compact ? ' seg-compact' : ''}`} role="group" aria-label="Cách điều khiển">
      {OPTIONS.map((o) => (
        <button
          key={o.mode}
          type="button"
          className={mode === o.mode ? 'active' : ''}
          aria-pressed={mode === o.mode}
          onClick={() => onChange(o.mode)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
