import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/protocol.ts';

// Same origin: in dev Vite forwards /socket.io to the game server, in production the server serves the page.
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io();
