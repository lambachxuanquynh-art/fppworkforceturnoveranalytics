import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';

interface ClaimedAdminRecord {
  username: string;
  salt: string;
  hashHex: string;
}

// In-memory store for first-run claim when ADMIN_PASSWORD env var is unset
let claimedAdmin: ClaimedAdminRecord | null = null;
const ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');

function getSessionSigningKey(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  const seed = process.env.ADMIN_PASSWORD?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (seed) {
    return crypto.createHmac('sha256', seed).update('fpp-session-signing-key-v1').digest('hex');
  }
  return ephemeralFallbackSecret;
}

function hashPassword(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getAuthStatus() {
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  const envConfigured = Boolean(envPassword && envPassword.length > 0);
  const configured = envConfigured || Boolean(claimedAdmin);
  return {
    configured,
    mode: envConfigured ? 'env' : claimedAdmin ? 'claimed' : 'setup_required',
    expectedUsername: envConfigured
      ? (process.env.ADMIN_USERNAME?.trim() || 'admin')
      : claimedAdmin?.username ?? 'admin',
  };
}

export function claimFirstRunAdmin(username: string, password: string): {
  ok: boolean;
  error?: string;
} {
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envPassword && envPassword.length > 0) {
    return {
      ok: false,
      error: 'Tài khoản quản trị đã được cấu hình qua biến môi trường. Vui lòng đăng nhập.',
    };
  }
  if (claimedAdmin) {
    return {
      ok: false,
      error: 'Tài khoản quản trị đã được kích hoạt trước đó. Vui lòng đăng nhập.',
    };
  }
  const cleanUser = username.trim();
  if (!cleanUser || password.length < 4) {
    return {
      ok: false,
      error: 'Tên đăng nhập không hợp lệ hoặc mật khẩu phải từ 4 ký tự trở lên.',
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const derived = hashPassword(password, salt);
  claimedAdmin = {
    username: cleanUser,
    salt,
    hashHex: derived.toString('hex'),
  };
  return { ok: true };
}

export function verifyLoginCredentials(username: string, password: string): {
  ok: boolean;
  error?: string;
} {
  const cleanUser = username.trim();
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  const envUser = process.env.ADMIN_USERNAME?.trim() || 'admin';

  if (envPassword && envPassword.length > 0) {
    const userMatch = safeEqualStrings(cleanUser, envUser);
    const passMatch = safeEqualStrings(password, envPassword);
    if (!userMatch || !passMatch) {
      return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu.' };
    }
    return { ok: true };
  }

  if (!claimedAdmin) {
    return {
      ok: false,
      error: 'Hệ thống chưa thiết lập mật khẩu lần đầu. Vui lòng thiết lập tài khoản Admin.',
    };
  }

  const userMatch = safeEqualStrings(cleanUser, claimedAdmin.username);
  const candidate = hashPassword(password, claimedAdmin.salt);
  const stored = Buffer.from(claimedAdmin.hashHex, 'hex');
  const passMatch = candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);

  if (!userMatch || !passMatch) {
    return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu.' };
  }
  return { ok: true };
}

export function issueSessionToken(username: string): string {
  const payloadObj = {
    sub: username.trim(),
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyBearerToken(req: IncomingMessage): {
  valid: boolean;
  username?: string;
} {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false };
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };

  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payloadB64)
    .digest('base64url');

  if (!safeEqualStrings(sigB64, expectedSig)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
      return { valid: false };
    }
    return { valid: true, username: parsed.sub };
  } catch {
    return { valid: false };
  }
}
