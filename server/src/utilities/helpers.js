// Small helpers used across the server.

import crypto from 'node:crypto';

export function randomCode(length = 8) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no ambiguous chars
  let out = '';
  const bytes = crypto.randomBytes(length * 2);
  for (let i = 0; out.length < length && i < bytes.length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function toPublicUser(user) {
  if (!user) return null;
  const { passwordHash, resetTokenHash, resetTokenExp, ...rest } = user;
  return rest;
}

/** Ensure a value is a plain Date (accepts ISO strings and Date). */
export function asDate(value) {
  return value instanceof Date ? value : new Date(value);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Parse "600+0" into ms values. */
export function parseClock(tc) {
  const [i, inc] = String(tc || '600+0').split('+').map(Number);
  return { initialMs: (i || 0) * 1000, incrementMs: (inc || 0) * 1000, unlimited: !i };
}

export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (m > 0 || total > 20) return `${m}:${String(s).padStart(2, '0')}`;
  return `${s}`;
}
