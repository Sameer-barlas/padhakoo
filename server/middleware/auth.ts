import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AUTH_COOKIE_NAME, env, getJwtSecret, isAuthConfigured } from '../config';
import { isDbConnected } from '../db';
import { UserModel, type UserDocument } from '../models/User';

export interface AuthenticatedRequest extends Request {
  authUser?: UserDocument;
}

interface TokenPayload {
  sub: string;
  tv: number;
}

export function setAuthCookie(res: Response, userId: string, tokenVersion: number): void {
  const secret = getJwtSecret();
  if (!secret) throw new Error('JWT secret not initialized.');
  const token = jwt.sign(
    { sub: userId, tv: tokenVersion } satisfies TokenPayload,
    secret,
    { expiresIn: '30d' }
  );
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: '/',
  });
}

export function requireAuthConfigured(_req: Request, res: Response, next: NextFunction): void {
  if (!isDbConnected()) {
    res.status(503).json({ error: 'Database is not connected yet. Add MONGODB_URI to enable accounts across devices.' });
    return;
  }
  if (!isAuthConfigured()) {
    res.status(503).json({ error: 'Auth keys are still initializing. Please try again in a second.' });
    return;
  }
  next();
}

/**
 * Lightweight CSRF check for cookie-authenticated mutating requests.
 */
export function csrfCheck(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) {
        next();
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return;
  }
  if (req.headers['x-requested-with'] === 'Padhakoo' || req.headers['x-requested-with'] === 'StudySprout') {
    next();
    return;
  }
  if (!req.cookies?.[AUTH_COOKIE_NAME]) {
    next();
    return;
  }
  res.status(403).json({ error: 'Missing request verification header.' });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isDbConnected() || !isAuthConfigured()) {
    res.status(503).json({ error: 'Database is not connected yet.' });
    return;
  }

  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as Partial<TokenPayload>;
    if (!decoded.sub || typeof decoded.sub !== 'string' || typeof decoded.tv !== 'number') {
      clearAuthCookie(res);
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }

    const user = await UserModel.findById(decoded.sub).exec();
    if (!user || user.tokenVersion !== decoded.tv) {
      clearAuthCookie(res);
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }

    req.authUser = user;
    next();
  } catch {
    clearAuthCookie(res);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}

/**
 * Populates `req.authUser` when a valid session cookie is present,
 * otherwise lets the request continue cleanly as a guest.
 */
export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  if (!isDbConnected() || !isAuthConfigured()) {
    next();
    return;
  }
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    next();
    return;
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as Partial<TokenPayload>;
    if (!decoded.sub || typeof decoded.sub !== 'string' || typeof decoded.tv !== 'number') {
      next();
      return;
    }
    const user = await UserModel.findById(decoded.sub).exec();
    if (user && user.tokenVersion === decoded.tv) {
      req.authUser = user;
    }
  } catch {
    // Treat expired/invalid cookie as guest for optional routes
  }
  next();
}
