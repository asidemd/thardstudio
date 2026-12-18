import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';

export interface AuthenticatedUser {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'editor';
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

const WORKSPACE_OWNER_EMAIL = 'mdaside111@gmail.com';

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token' });
    return;
  }

  // 1. Check server-signed email/password session token
  const session = verifySessionToken(token);
  if (session) {
    try {
      const [dbUser] = await db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
        })
        .from(users)
        .where(eq(users.id, session.userId))
        .limit(1);

      if (!dbUser) {
        res.status(401).json({ error: 'Unauthorized: User account no longer exists' });
        return;
      }

      req.authUser = {
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        role: dbUser.role === 'admin' ? 'admin' : 'editor',
      };
      next();
      return;
    } catch (error) {
      console.error('Session lookup failed:', error);
      res.status(500).json({ error: 'Authentication verification failed' });
      return;
    }
  }

  // 2. Fallback to Firebase ID Token verification
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!email) {
      res.status(401).json({ error: 'Unauthorized: Verified account has no email' });
      return;
    }

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!existing && email !== WORKSPACE_OWNER_EMAIL) {
      res.status(403).json({
        error: 'Forbidden: Your account is not authorized for Thard Studio admin access.',
      });
      return;
    }

    const displayName =
      decoded.name || existing?.name || email.split('@')[0] || 'Studio User';
    const role: 'admin' | 'editor' =
      email === WORKSPACE_OWNER_EMAIL
        ? 'admin'
        : existing?.role === 'admin'
          ? 'admin'
          : 'editor';

    const [synced] = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        name: displayName,
        role,
        avatarUrl: decoded.picture || existing?.avatarUrl || null,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          uid: decoded.uid,
          avatarUrl: decoded.picture || existing?.avatarUrl || null,
          updatedAt: new Date(),
        },
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
      });

    req.authUser = {
      id: synced.id,
      email: synced.email,
      name: synced.name,
      role: synced.role === 'admin' ? 'admin' : 'editor',
    };
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session token' });
  }
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({
      error: 'Forbidden: Only administrators can modify studio settings and team access.',
    });
    return;
  }
  next();
}
