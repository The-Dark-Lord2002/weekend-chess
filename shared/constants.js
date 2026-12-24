// Shared constants — imported by both client and server.
// client/vite.config.js and server scripts alias "shared/" to this directory.

export const TIME_CONTROLS = [
  { id: '1+0',    label: 'Bullet',  initial: 60,     increment: 0 },
  { id: '3+2',    label: 'Blitz',   initial: 180,    increment: 2 },
  { id: '5+0',    label: 'Blitz',   initial: 300,    increment: 0 },
  { id: '10+0',   label: 'Rapid',   initial: 600,    increment: 0 },
  { id: '15+10',  label: 'Rapid',   initial: 900,    increment: 10 },
  { id: '30+0',   label: 'Classical', initial: 1800, increment: 0 },
  { id: '0+0',    label: 'Unlimited', initial: 0,    increment: 0 },
];

export function parseTimeControl(tc) {
  const [initial, increment] = String(tc || '600+0').split('+').map(Number);
  return { initial: (initial || 0) * 1000, increment: (increment || 0) * 1000 };
}

export const TIME_CONTROL_LABELS = Object.fromEntries(
  TIME_CONTROLS.map((t) => [t.id, `${t.label} • ${t.id.replace('+0', '+0')}`]),
);

export const SCORING = { WIN: 1, DRAW: 0.5, LOSS: 0 };

export const MATCH_DAYS = [
  { value: 'FRIDAY',   label: 'Friday' },
  { value: 'SATURDAY', label: 'Saturday' },
  { value: 'SUNDAY',   label: 'Sunday' },
];

export const LEAGUE_MIN_PLAYERS = 2;
export const LEAGUE_MAX_PLAYERS = 16;

export const MAX_PLAYERS_OPTIONS = [4, 6, 8, 10, 12, 14, 16];

export const NOTIFICATION_TYPES = {
  LEAGUE_INVITE: 'LEAGUE_INVITE',
  SEASON_STARTED: 'SEASON_STARTED',
  MATCH_SCHEDULED: 'MATCH_SCHEDULED',
  MATCH_STARTING: 'MATCH_STARTING',
  OPPONENT_ONLINE: 'OPPONENT_ONLINE',
  DRAW_OFFER: 'DRAW_OFFER',
  MATCH_RESULT: 'MATCH_RESULT',
  RESCHEDULE_REQUEST: 'RESCHEDULE_REQUEST',
  SEASON_COMPLETED: 'SEASON_COMPLETED',
};

// Socket event names (client ↔ server contract)
export const SOCKETS = {
  // client → server
  MATCH_JOIN: 'match:join',
  MATCH_LEAVE: 'match:leave',
  MATCH_MOVE: 'match:move',
  MATCH_RESIGN: 'match:resign',
  DRAW_OFFER: 'draw:offer',
  DRAW_ACCEPT: 'draw:accept',
  DRAW_DECLINE: 'draw:decline',
  CHAT_SEND: 'chat:send',
  SPECTATE: 'spectate:join',
  // server → client
  MATCH_STATE: 'match:state',
  MATCH_JOINED: 'match:joined',
  MOVE_MADE: 'move:made',
  MOVE_REJECTED: 'move:rejected',
  CLOCK: 'clock',
  GAME_OVER: 'game:over',
  DRAW_OFFERED: 'draw:offered',
  DRAW_RESOLVED: 'draw:resolved',
  CHAT_MESSAGE: 'chat:message',
  OPPONENT_STATUS: 'opponent:status',
  ERROR: 'error',
};

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
