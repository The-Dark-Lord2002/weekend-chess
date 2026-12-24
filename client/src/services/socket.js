// Socket.IO singleton — authenticates with the JWT, auto-reconnects, and
// exposes helpers to join match rooms. State sync is pull-based on
// (re)connect: pages re-request the authoritative snapshot.

import { io } from 'socket.io-client';
import { SOCKETS } from 'shared/constants';

let socket = null;

export function getSocket() {
  if (socket) return socket;
  const token = localStorage.getItem('wcl_token');
  socket = io(import.meta.env.VITE_WS_URL || '/', {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 800,
    reconnectionDelayMax: 5000,
  });
  socket.on('disconnect', () => { /* auto-reconnect handled by socket.io */ });
  return socket;
}

export function destroySocket() {
  if (socket) { socket.disconnect(); socket = null; }
}

export { SOCKETS };
