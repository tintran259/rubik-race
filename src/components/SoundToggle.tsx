import { useSyncExternalStore } from 'react';
import { sfx } from '../sound.ts';
import { SoundOffIcon, SoundOnIcon } from './Icons.tsx';

/** Mute / unmute button; the choice is kept on this device. */
export function SoundToggle() {
  const on = useSyncExternalStore(sfx.subscribe, sfx.getEnabled);
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={on ? 'Tắt âm thanh' : 'Bật âm thanh'}
      aria-pressed={on}
      onClick={() => sfx.setEnabled(!on)}
    >
      {on ? <SoundOnIcon /> : <SoundOffIcon />}
    </button>
  );
}
