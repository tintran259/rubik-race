import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { socket } from './socket.ts';
import { sfx } from './sound.ts';
import { runSplash } from './splash.ts';
import './styles.css';

// Browsers allow sound only after a tap or key press: unlock audio on the first one.
const unlock = () => sfx.unlock();
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

void runSplash(socket);
