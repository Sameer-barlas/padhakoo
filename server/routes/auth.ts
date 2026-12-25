import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  clearAuthCookie,
  csrfCheck,
  requireAuth,
  requireAuthConfigured,
  setAuthCookie,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { PushSubscriptionModel } from '../models/PushSubscription';
import { ReminderLogModel } from '../models/ReminderLog';
import { ReviewModel } from '../models/Review';
import { ScheduledTimerModel } from '../models/ScheduledTimer';
import { SessionModel } from '../models/Session';
import { UserModel } from '../models/User';

const router = Router();

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters.')
  .max(30, 'Username must be at most 30 characters.')
  .regex(/^[a-z0-9._-]+$/, 'Username can only use lowercase letters, numbers, dots, underscores, or hyphens.');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password is too long.');

const registerSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  name: z.string().trim().max(30, 'Name must be at most 30 characters.').optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
});

const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, 'Password is required.').max(128),
});

const resetPasswordSchema = z.object({
  username: usernameSchema,
  recoveryCode: z.string().trim().min(8).max(40),
  newPassword: passwordSchema,
});

function extractUsernameKey(req: { body?: unknown }): string {
  if (req.body && typeof req.body === 'object' && 'username' in req.body) {
    const raw = (req.body as { username?: unknown }).username;
    if (typeof raw === 'string') {
      return raw.trim().toLowerCase().slice(0, 30);
    }
  }
  return '';
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip || '127.0.0.1')}:${extractUsernameKey(req)}`,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

function generateRecoveryCode(): string {
  const raw = crypto.randomBytes(8).toString('hex').toUpperCase();
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

function normalizeRecoveryCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-F0-9]/g, '');
}

router.post('/register', csrfCheck, requireAuthConfigured, authLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  try {
    const existing = await UserModel.findOne({ username: parsed.data.username }).lean().exec();
    if (existing) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }

    const recoveryCode = generateRecoveryCode();
    const [passwordHash, recoveryHash] = await Promise.all([
      bcrypt.hash(parsed.data.password, 10),
      bcrypt.hash(normalizeRecoveryCode(recoveryCode), 10),
    ]);

    const user = await UserModel.create({
      username: parsed.data.username,
      passwordHash,
      recoveryHash,
      tokenVersion: 0,
      name: parsed.data.name || parsed.data.username,
      timezone: parsed.data.timezone || 'UTC',
      profileUpdatedAt: Date.now(),
    });

    setAuthCookie(res, String(user._id), user.tokenVersion);
    res.status(201).json({
      user: {
        id: String(user._id),
        username: user.username,
        name: user.name,
        timezone: user.timezone,
      },
      recoveryCode,
    });
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    res.status(500).json({ error: 'Could not create account right now.' });
  }
});

router.post('/login', csrfCheck, requireAuthConfigured, authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  try {
    const user = await UserModel.findOne({ username: parsed.data.username }).exec();
    if (!user) {
      res.status(401).json({ error: 'Incorrect username or password.' });
      return;
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Incorrect username or password.' });
      return;
    }

    setAuthCookie(res, String(user._id), user.tokenVersion);
    res.json({
      user: {
        id: String(user._id),
        username: user.username,
        name: user.name,
        timezone: user.timezone,
      },
    });
  } catch {
    res.status(500).json({ error: 'Could not sign in right now.' });
  }
});

router.post('/logout', csrfCheck, (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.post('/reset-password', csrfCheck, requireAuthConfigured, authLimiter, async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset details.' });
    return;
  }

  try {
    const user = await UserModel.findOne({ username: parsed.data.username }).exec();
    if (!user) {
      res.status(401).json({ error: 'Invalid username or recovery code.' });
      return;
    }

    const normalized = normalizeRecoveryCode(parsed.data.recoveryCode);
    const validCode = await bcrypt.compare(normalized, user.recoveryHash);
    if (!validCode) {
      res.status(401).json({ error: 'Invalid username or recovery code.' });
      return;
    }

    const newRecoveryCode = generateRecoveryCode();
    const [passwordHash, recoveryHash] = await Promise.all([
      bcrypt.hash(parsed.data.newPassword, 10),
      bcrypt.hash(normalizeRecoveryCode(newRecoveryCode), 10),
    ]);

    user.passwordHash = passwordHash;
    user.recoveryHash = recoveryHash;
    user.tokenVersion += 1;
    await user.save();

    clearAuthCookie(res);
    res.json({ ok: true, recoveryCode: newRecoveryCode });
  } catch {
    res.status(500).json({ error: 'Could not reset password right now.' });
  }
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  res.json({
    user: {
      id: String(user._id),
      username: user.username,
      name: user.name,
      timezone: user.timezone,
    },
  });
});

router.delete('/account', csrfCheck, requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = String(req.authUser!._id);
  try {
    await Promise.all([
      SessionModel.deleteMany({ userId }).exec(),
      ReviewModel.deleteMany({ userId }).exec(),
      PushSubscriptionModel.deleteMany({ userId }).exec(),
      ReminderLogModel.deleteMany({ userId }).exec(),
      ScheduledTimerModel.deleteMany({ userId }).exec(),
      UserModel.deleteOne({ _id: req.authUser!._id }).exec(),
    ]);
    clearAuthCookie(res);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not delete account right now.' });
  }
});

export default router;
