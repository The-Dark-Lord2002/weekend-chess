// Authentication controller: register, login, password reset, profile.

import crypto from 'node:crypto';
import { asyncHandler, HttpError } from '../middleware/auth.js';
import { hashPassword, verifyPassword, signToken, hashResetToken } from '../services/authService.js';
import { toPublicUser, randomCode } from '../utilities/helpers.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthController(repo, mailer) {
  const issueToken = (user) => signToken(user);

  return {
    register: asyncHandler(async (req, res) => {
      const { email, username, password } = req.body;
      if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Invalid email address');
      if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
        throw new HttpError(400, 'Username must be 3-24 characters (letters, numbers, underscore)');
      }
      if (typeof password !== 'string' || password.length < 8) {
        throw new HttpError(400, 'Password must be at least 8 characters');
      }
      const passwordHash = await hashPassword(password);
      let user;
      try {
        user = await repo.createUser({ email, username, passwordHash });
      } catch (err) {
        if (err.code === 'EMAIL_TAKEN') throw new HttpError(409, 'An account with this email already exists');
        if (err.code === 'USERNAME_TAKEN') throw new HttpError(409, 'This username is already taken');
        throw err;
      }
      res.status(201).json({ token: issueToken(user), user: toPublicUser(user) });
    }),

    login: asyncHandler(async (req, res) => {
      const { email, password } = req.body;
      const user = await repo.findUserByEmail(email || '');
      if (!user || !(await verifyPassword(password || '', user.passwordHash))) {
        throw new HttpError(401, 'Invalid email or password');
      }
      await repo.updateUser(user.id, { isOnline: true, lastSeenAt: new Date() });
      const profile = await repo.getProfile(user.id);
      res.json({ token: issueToken(user), user: toPublicUser(user), profile });
    }),

    me: asyncHandler(async (req, res) => {
      const profile = await repo.getProfile(req.user.id);
      const unread = await repo.unreadCount(req.user.id);
      res.json({ user: toPublicUser(req.user), profile, unreadNotifications: unread });
    }),

    logout: asyncHandler(async (req, res) => {
      await repo.updateUser(req.user.id, { isOnline: false, lastSeenAt: new Date() });
      res.json({ ok: true });
    }),

    // Step 1 of password recovery. Always answers 200 (no account enumeration).
    forgotPassword: asyncHandler(async (req, res) => {
      const { email } = req.body;
      const user = await repo.findUserByEmail(email || '');
      if (user) {
        const token = crypto.randomBytes(24).toString('hex');
        await repo.setResetToken(user.id, hashResetToken(token), new Date(Date.now() + 3600_000));
        const resetLink = `${mailer.clientUrl}/reset-password?token=${token}`;
        await mailer.send({
          to: user.email,
          subject: 'Reset your Weekend Chess League password',
          text: `Hi ${user.username},\n\nReset your password with this link (valid 1 hour):\n${resetLink}\n\nIf you didn't request this, ignore this email.`,
        });
        // In dev without SMTP, log the link so the flow stays testable.
        if (!mailer.enabled) console.log(`[dev] Password reset link for ${user.email}: ${resetLink}`);
      }
      res.json({ ok: true, message: 'If an account exists for that email, a reset link has been sent.' });
    }),

    // Step 2: verify token, set new password.
    resetPassword: asyncHandler(async (req, res) => {
      const { token, password } = req.body;
      if (typeof password !== 'string' || password.length < 8) {
        throw new HttpError(400, 'Password must be at least 8 characters');
      }
      const user = await repo.findByResetToken(hashResetToken(token || ''));
      if (!user) throw new HttpError(400, 'Reset link is invalid or expired');
      await repo.updatePassword(user.id, await hashPassword(password));
      res.json({ ok: true, message: 'Password updated — you can now sign in.' });
    }),

    updateProfile: asyncHandler(async (req, res) => {
      const { bio, country, avatarUrl } = req.body;
      const patch = {};
      if (typeof bio === 'string') patch.bio = bio.slice(0, 280);
      if (typeof country === 'string') patch.country = country.slice(0, 40);
      if (typeof avatarUrl === 'string') patch.avatarUrl = avatarUrl.slice(0, 500);
      const profile = await repo.updateProfile(req.user.id, patch);
      res.json({ profile });
    }),
  };
}
