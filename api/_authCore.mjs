import crypto from 'node:crypto';

/** @typedef {{ username: string; salt: string; hashHex: string }} ClaimedAdminRecord */

/** @type {ClaimedAdminRecord | null} */
let claimedAdmin = null;
const ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');

function getSessionSigningKey() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  const seed = process.env.ADMIN_PASSWORD?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (seed) {
    return crypto.createHmac('sha256', seed).update('fpp-session-signing-key-v1').digest('hex');
  }
  return ephemeralFallbackSecret;
}

/**
 * @param {string} password
 * @param {string} saltHex
 */
function hashPassword(password, saltHex) {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
}

/**
 * @param {string} a
 * @param {string} b
 */
function safeEqualStrings(a, b) {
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

/**
 * @param {string} username
 * @param {string} password
 */
export function claimFirstRunAdmin(username, password) {
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envPassword && envPassword.length > 0) {
    return {
      ok: false,
      code: 'already_configured',
      error: 'Tài khoản quản trị đã được cấu hình qua biến môi trường. Vui lòng đăng nhập.',
    };
  }
  if (claimedAdmin) {
    return {
      ok: false,
      code: 'already_configured',
      error: 'Tài khoản quản trị đã được kích hoạt trước đó. Vui lòng đăng nhập.',
    };
  }
  const cleanUser = String(username || '').trim();
  if (!cleanUser || String(password || '').length < 4) {
    return {
      ok: false,
      code: 'invalid_input',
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

/**
 * @param {string} username
 * @param {string} password
 */
export function verifyLoginCredentials(username, password) {
  const cleanUser = String(username || '').trim();
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  const envUser = process.env.ADMIN_USERNAME?.trim() || 'admin';

  if (envPassword && envPassword.length > 0) {
    const userMatch = safeEqualStrings(cleanUser, envUser);
    const passMatch = safeEqualStrings(String(password || ''), envPassword);
    if (!userMatch || !passMatch) {
      return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu.' };
    }
    return { ok: true };
  }

  if (!claimedAdmin) {
    return {
      ok: false,
      code: 'setup_required',
      error:
        'Chưa cấu hình mật khẩu trên máy chủ (ADMIN_USERNAME & ADMIN_PASSWORD). Vui lòng kích hoạt lần đầu hoặc thiết lập biến môi trường.',
    };
  }

  const userMatch = safeEqualStrings(cleanUser, claimedAdmin.username);
  const candidate = hashPassword(String(password || ''), claimedAdmin.salt);
  const stored = Buffer.from(claimedAdmin.hashHex, 'hex');
  const passMatch = candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);

  if (!userMatch || !passMatch) {
    return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu.' };
  }
  return { ok: true };
}

/**
 * @param {string} username
 */
export function issueSessionToken(username) {
  const payloadObj = {
    sub: String(username || '').trim(),
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

/**
 * @param {import('node:http').IncomingMessage} req
 */
export function verifyBearerToken(req) {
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
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
      return { valid: false };
    }
    return { valid: true, username: parsed.sub };
  } catch {
    return { valid: false };
  }
}
