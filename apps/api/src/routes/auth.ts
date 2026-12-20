import { Router } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { loginSchema, registerSchema } from '@routesphere/validation';
import { AppError, Role } from '@routesphere/shared';
import { authenticate } from '../middleware/auth';

const router = Router();

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'routesphere-dev-access-secret-32chars';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'routesphere-dev-refresh-secret-32chars';
const SALT = 'routesphere_seed_salt_2026';

function hashPassword(password: string): string {
  return crypto.scryptSync(password, SALT, 64).toString('hex');
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function issueTokens(userId: string, tenantId: string, role: Role, email: string) {
  const accessToken = jwt.sign({ userId, tenantId, role, email }, ACCESS_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ userId, tenantId, role, email, jti: crypto.randomUUID() }, REFRESH_SECRET, {
    expiresIn: '7d',
  });
  return { accessToken, refreshToken };
}

router.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: body.email },
      include: { memberships: { where: { isActive: true }, include: { tenant: true } } },
    });

    if (!user || !user.isActive || user.passwordHash !== hashPassword(body.password)) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const membership = user.memberships[0];
    if (!membership) {
      throw new AppError(403, 'NO_ACTIVE_TENANT', 'User has no active organization membership');
    }

    const tokens = issueTokens(user.id, membership.tenantId, membership.role as Role, user.email);

    await prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: hashToken(tokens.refreshToken),
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: membership.role,
          tenantId: membership.tenantId,
          tenantName: membership.tenant.name,
        },
        ...tokens,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'Email is already registered');
    }

    const tenant = await prisma.tenant.findUnique({ where: { slug: body.tenantSlug } });
    if (!tenant) {
      throw new AppError(404, 'TENANT_NOT_FOUND', 'Organization not found');
    }

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: body.email,
          fullName: body.fullName,
          phone: body.phone,
          passwordHash: hashPassword(body.password),
        },
      });
      await tx.membership.create({
        data: { userId: created.id, tenantId: tenant.id, role: body.role },
      });
      return created;
    });

    const tokens = issueTokens(user.id, tenant.id, body.role as Role, user.email);
    await prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: hashToken(tokens.refreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: body.role,
          tenantId: tenant.id,
          tenantName: tenant.name,
        },
        ...tokens,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      throw new AppError(400, 'MISSING_REFRESH_TOKEN', 'Refresh token is required');
    }

    const payload = jwt.verify(refreshToken, REFRESH_SECRET) as {
      userId: string;
      tenantId: string;
      role: Role;
      email: string;
    };

    const tokenHash = hashToken(refreshToken);
    const session = await prisma.session.findUnique({ where: { refreshTokenHash: tokenHash } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new AppError(401, 'SESSION_REVOKED', 'Session is invalid or revoked');
    }

    // Rotate refresh token
    const tokens = issueTokens(payload.userId, payload.tenantId, payload.role, payload.email);
    await prisma.$transaction([
      prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } }),
      prisma.session.create({
        data: {
          userId: payload.userId,
          refreshTokenHash: hashToken(tokens.refreshToken),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    ]);

    res.json({ success: true, data: tokens });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', authenticate, async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await prisma.session.updateMany({
        where: { userId: req.user!.userId, refreshTokenHash: hashToken(refreshToken) },
        data: { revokedAt: new Date() },
      });
    } else {
      await prisma.session.updateMany({
        where: { userId: req.user!.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ success: true, data: { message: 'Logged out successfully' } });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, email: true, fullName: true, phone: true, createdAt: true },
    });
    res.json({ success: true, data: { ...user, role: req.user!.role, tenantId: req.user!.tenantId } });
  } catch (err) {
    next(err);
  }
});

export default router;
