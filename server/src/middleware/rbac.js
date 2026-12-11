import jwt from 'jsonwebtoken';
import { AgentLog } from '../models/index.js';

export const ROLE_PERMISSIONS = {
  manager: [
    'orders:read',
    'orders:create',
    'approvals:decide',
    'approvals:modify',
    'passports:read',
    'graph:read',
    'logs:read',
    'chat:use',
    'vendors:read',
    'vendors:write',
    'quotes:write',
    'exporters:write',
    'inventory:read',
    'inventory:write',
    'finance:read',
    'finance:write',
    'forecasts:read',
    'vehicles:read',
    'vehicles:write',
    'ops:write',
    'users:read',
    'users:write',
  ],
  procurement: [
    'orders:read',
    'orders:create',
    'vendors:read',
    'vendors:write',
    'quotes:write',
    'weights:write',
    'procurement:replan',
    'exporters:write',
    'passports:read',
    'graph:read',
    'logs:read',
    'inventory:read',
    'chat:use',
    'forecasts:read',
    'vehicles:read',
    'vehicles:write',
    'users:read',
  ],
  finance: [
    'orders:read',
    'orders:create',
    'exporters:write',
    'finance:read',
    'finance:write',
    'approvals:decide',
    'passports:read',
    'graph:read',
    'logs:read',
    'vendors:read',
    'chat:use',
    'forecasts:read',
    'inventory:read',
    'vehicles:read',
    'users:read',
  ],
  inventory: [
    'orders:read',
    'orders:create',
    'exporters:write',
    'inventory:read',
    'inventory:write',
    'vehicles:read',
    'vehicles:write',
    'passports:read',
    'graph:read',
    'logs:read',
    'vendors:read',
    'chat:use',
    'forecasts:read',
    'users:read',
  ],
  operations: [
    'orders:read',
    'orders:create',
    'exporters:write',
    'inventory:read',
    'inventory:write',
    'vehicles:read',
    'vehicles:write',
    'vendors:write',
    'quotes:write',
    'ops:write',
    'passports:read',
    'graph:read',
    'logs:read',
    'vendors:read',
    'chat:use',
    'forecasts:read',
    'users:read',
  ],
  transport: [
    'orders:read',
    'orders:create',
    'exporters:write',
    'vehicles:read',
    'vehicles:write',
    'inventory:read',
    'ops:write',
    'passports:read',
    'graph:read',
    'logs:read',
    'vendors:read',
    'chat:use',
    'forecasts:read',
    'users:read',
  ],
  admin: ['*'],
};

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes('*') || perms.includes(permission);
}

export function signUserToken(user) {
  const secret = process.env.JWT_SECRET || 'cs01-innovex26-rise2gether-secret-key';
  const permissions = ROLE_PERMISSIONS[user.role] || [];
  return jwt.sign(
    {
      userId: user.userId,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      title: user.title,
      permissions,
    },
    secret,
    { expiresIn: '24h' }
  );
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const queryToken = req.query.token;
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : queryToken;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  try {
    const secret = process.env.JWT_SECRET || 'cs01-innovex26-rise2gether-secret-key';
    req.user = jwt.verify(token, secret);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function requirePermission(...neededPermissions) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const allowed = neededPermissions.every((perm) => hasPermission(req.user.role, perm));
    if (!allowed) {
      await AgentLog.create({
        logId: `LOG-AUTH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        orderId: req.params?.id || 'RBAC',
        agent: 'System',
        action: 'RBAC_ACCESS_DENIED',
        mode: 'deterministic',
        inputSummary: `${req.user.name} (${req.user.role}) attempted ${req.method} ${req.originalUrl}`,
        outputSummary: `Missing permission: ${neededPermissions.join(', ')}`,
        status: 'warning',
        durationMs: 1,
      }).catch(() => {});

      return res.status(403).json({
        error: `Access denied for role "${req.user.role}". Required permission: ${neededPermissions.join(', ')}`,
        requiredPermissions: neededPermissions,
        currentRole: req.user.role,
      });
    }
    next();
  };
}
