import type { Socket } from 'socket.io-client';

/** The splash stays at least this long, so it reads as a brand moment rather than a flicker. */
const MIN_VISIBLE_MS = 1300;
/** Stop waiting for the server after this long: practice works offline, Home shows the connection state. */
const CONNECT_TIMEOUT_MS = 6000;
/** After this long, explain the wait (a free server may be waking up). */
const SLOW_CONNECT_MS = 2500;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Drives the splash written in index.html: the loading bar follows real steps
 * (app code, fonts, server connection), then the splash fades out.
 */
export async function runSplash(socket: Socket) {
  const el = document.getElementById('splash');
  if (!el) return;
  const bar = el.querySelector<HTMLElement>('.splash-progress');
  const text = el.querySelector<HTMLElement>('.splash-text');
  const step = (percent: number, label: string) => {
    if (bar) bar.style.width = `${percent}%`;
    if (text) text.textContent = label;
  };

  step(40, 'Đang tải giao diện…');
  await Promise.race([document.fonts?.ready, sleep(1500)]);

  step(70, 'Đang kết nối máy chủ…');
  const slow = setTimeout(() => text && (text.textContent = 'Máy chủ đang khởi động, chờ chút nhé…'), SLOW_CONNECT_MS);
  await Promise.race([
    new Promise<void>((resolve) => (socket.connected ? resolve() : socket.once('connect', () => resolve()))),
    sleep(CONNECT_TIMEOUT_MS),
  ]);
  clearTimeout(slow);

  step(100, socket.connected ? 'Sẵn sàng!' : 'Chưa kết nối được máy chủ, bạn vẫn có thể luyện tập');
  await sleep(Math.max(socket.connected ? 250 : 1200, MIN_VISIBLE_MS - performance.now()));

  el.classList.add('hide');
  setTimeout(() => el.remove(), 400);
}
