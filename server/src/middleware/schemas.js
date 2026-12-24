// Zod request-body schemas for REST validation.

import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/, 'letters, numbers, underscore only'),
  password: z.string().min(8).max(72),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const forgotSchema = z.object({ email: z.string().email() });

export const resetSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(8).max(72),
});

export const profilePatchSchema = z.object({
  bio: z.string().max(280).optional(),
  country: z.string().max(40).optional(),
  avatarUrl: z.string().max(500).optional(),
});

export const leagueCreateSchema = z.object({
  name: z.string().min(3).max(60),
  description: z.string().max(500).optional(),
  logoUrl: z.string().max(500).optional(),
  maxPlayers: z.number().int().min(2).max(16),
  startDate: z.string().optional(),
  timezone: z.string().optional(),
  matchDays: z.array(z.enum(['FRIDAY', 'SATURDAY', 'SUNDAY'])).min(1),
  matchHour: z.number().int().min(0).max(23),
  matchMinute: z.number().int().min(0).max(59).optional(),
  timeControl: z.string().regex(/^\d+\+\d+$/),
  format: z.enum(['SINGLE', 'DOUBLE']),
});

export const leagueUpdateSchema = z.object({
  name: z.string().min(3).max(60).optional(),
  description: z.string().max(500).optional(),
  logoUrl: z.string().max(500).optional(),
  maxPlayers: z.number().int().min(2).max(16).optional(),
  timezone: z.string().optional(),
  matchDays: z.array(z.enum(['FRIDAY', 'SATURDAY', 'SUNDAY'])).min(1).optional(),
  matchHour: z.number().int().min(0).max(23).optional(),
  matchMinute: z.number().int().min(0).max(59).optional(),
  timeControl: z.string().regex(/^\d+\+\d+$/).optional(),
  format: z.enum(['SINGLE', 'DOUBLE']).optional(),
});

export const inviteSchema = z.object({ email: z.string().email() });

export const joinSchema = z.object({ code: z.string().min(4).max(10) });

export const startSeasonSchema = z.object({ startDate: z.string().optional() });

export const rescheduleRequestSchema = z.object({
  proposedAt: z.string().min(4),
  reason: z.string().max(280).optional(),
});

export const rescheduleRespondSchema = z.object({
  requestId: z.string().min(1),
  approve: z.boolean(),
});

export const adminRescheduleSchema = z.object({ scheduledAt: z.string().min(4) });

export const adminForfeitSchema = z.object({ winnerId: z.string().nullable().optional() });

export const markReadSchema = z.object({ ids: z.array(z.string()).optional() });

export const moveSchema = z.object({
  from: z.string().min(2).max(2),
  to: z.string().min(2).max(2),
  promotion: z.enum(['q', 'r', 'b', 'n']).optional(),
});

export const chatSchema = z.object({ text: z.string().min(1).max(300) });
