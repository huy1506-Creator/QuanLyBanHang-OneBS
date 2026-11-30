/**
 * ==========================================================================
 * FILE: auth-security.js
 * Tầng bảo mật Backend:
 *  - Băm mật khẩu chuẩn scrypt + salt ngẫu nhiên (timing-safe verification)
 *  - Ký & xác thực JWT (HMAC-SHA256) quản lý phiên đăng nhập theo vai trò
 *  - Sinh mã đơn hàng & License Key an toàn bằng crypto.randomBytes
 * ==========================================================================
 */

const crypto = require('crypto');

const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  process.env.JWT_SECRET ||
  'onebs-dev-secret-change-in-production-2026';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 ngày

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const normalized = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64').toString('utf8');
}

function isHashedPassword(stored) {
  return typeof stored === 'string' && stored.startsWith('scrypt$') && stored.split('$').length === 3;
}

function hashPassword(plainPassword, fixedSalt = null) {
  const salt = fixedSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(plainPassword, storedValue) {
  const plain = String(plainPassword || '');
  const stored = String(storedValue || '');
  if (!plain || !stored) return { ok: false, needsUpgrade: false };

  if (isHashedPassword(stored)) {
    const [, salt, expectedHex] = stored.split('$');
    try {
      const derived = crypto.scryptSync(plain, salt, 64);
      const expected = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expected.length) return { ok: false, needsUpgrade: false };
      return { ok: crypto.timingSafeEqual(derived, expected), needsUpgrade: false };
    } catch {
      return { ok: false, needsUpgrade: false };
    }
  }

  // Hỗ trợ tự động nâng cấp dữ liệu mật khẩu cũ trong DB sang scrypt
  const a = Buffer.from(plain, 'utf8');
  const b = Buffer.from(stored, 'utf8');
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
    return { ok: true, needsUpgrade: true };
  }
  return { ok: false, needsUpgrade: false };
}

function signAuthToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: Number(user.id),
      username: String(user.username || ''),
      role: String(user.role || 'customer').toLowerCase(),
      iat: now,
      exp: now + TOKEN_TTL_SECONDS
    })
  );
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${signature}`;
}

function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${payload}`).digest()
  );

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(payload));
    const now = Math.floor(Date.now() / 1000);
    if (!decoded || !decoded.sub || (decoded.exp && decoded.exp < now)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function extractBearerToken(req) {
  const authHeader = String(req.headers?.authorization || '');
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

function generateOrderCode() {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `ONEBS-${rand}`;
}

function generateLicenseKey() {
  const partA = crypto.randomBytes(3).toString('hex').toUpperCase();
  const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ONEBS-KEY-${partA}-${partB}-2026`;
}

module.exports = {
  hashPassword,
  verifyPassword,
  isHashedPassword,
  signAuthToken,
  verifyAuthToken,
  extractBearerToken,
  generateOrderCode,
  generateLicenseKey
};
