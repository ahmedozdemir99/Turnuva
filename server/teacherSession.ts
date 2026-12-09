import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const TEACHER_COOKIE = '__Host-oyun-ogretmen';
export const LOCAL_HTTP_TEACHER_COOKIE = 'oyun-ogretmen';
export const TEACHER_TTL = 8 * 60 * 60;
const digest = (value: string) => createHash('sha256').update(value).digest();

type ParsedConfig =
  | { kind: 'plain'; password: string; key: string }
  | { kind: 'scrypt'; saltHex: string; hashHex: string; key: string };

// Support either env-configured PASSWORD:KEY or salted scrypt hashes stored in local SQLite.
function parseConfig(config: string | undefined): ParsedConfig | undefined {
  if (!config) return undefined;
  const scryptParts = config.match(/^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128}):([\w-]{43})$/u);
  if (scryptParts) {
    return { kind: 'scrypt', saltHex: scryptParts[1], hashHex: scryptParts[2], key: scryptParts[3] };
  }
  const parts = config.match(/^([!-9;-~]{10,64}):([\w-]{43})$/u);
  return parts ? { kind: 'plain', password: parts[1], key: parts[2] } : undefined;
}

export const teacherConfigured = (secret: string | undefined): secret is string => Boolean(parseConfig(secret));

export function validTeacherPasswordFormat(password: unknown): password is string {
  return typeof password === 'string' && /^[!-9;-~]{10,64}$/u.test(password);
}

export function hashTeacherPassword(password: string): string {
  if (!validTeacherPasswordFormat(password)) {
    throw new Error('Teacher password does not meet format requirements.');
  }
  const saltHex = randomBytes(16).toString('hex');
  const hashHex = scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
  const key = randomBytes(32).toString('base64url');
  return `scrypt$${saltHex}$${hashHex}:${key}`;
}

export function matchesTeacherSecret(candidate: unknown, secret: string | undefined) {
  const config = parseConfig(secret);
  if (!config || typeof candidate !== 'string' || candidate.length > 128) return false;
  if (config.kind === 'plain') {
    return timingSafeEqual(digest(candidate), digest(config.password));
  }
  const derived = scryptSync(candidate, Buffer.from(config.saltHex, 'hex'), 64);
  return timingSafeEqual(derived, Buffer.from(config.hashHex, 'hex'));
}

function signature(payload: string, secret: string) {
  return createHmac('sha256', secret).update('oyun-kulubu:teacher-session:v1:').update(payload).digest('base64url');
}

export type CookieOptions = {
  partitioned?: boolean;
  secure?: boolean;
};

export function createTeacherCookie(secret: string, now = Date.now(), options?: CookieOptions) {
  const config = parseConfig(secret);
  if (!config) throw new Error('Teacher session secret unavailable');
  const payload = `${Math.floor(now / 1000) + TEACHER_TTL}.${randomBytes(16).toString('base64url')}`;
  return cookieHeader(payload + '.' + signature(payload, config.key), TEACHER_TTL, options);
}

export function cookieHeader(value = '', age = 0, options?: CookieOptions) {
  const secure = options?.secure ?? true;
  if (!secure) {
    return `${LOCAL_HTTP_TEACHER_COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax`;
  }
  const sameSite = options?.partitioned ? 'SameSite=None; Partitioned' : 'SameSite=Strict';
  return `${TEACHER_COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; ${sameSite}`;
}

function extractCookieValue(cookie: string, name: string) {
  return cookie.split(';').map(s => s.trim()).find(s => s.startsWith(name + '='))?.slice(name.length + 1);
}

export function hasTeacherSession(cookie: string | undefined, secret: string | undefined, now = Date.now(), allowLocalHttp = false) {
  const config = parseConfig(secret);
  if (!config || !cookie) return false;
  const value = extractCookieValue(cookie, TEACHER_COOKIE) ?? (allowLocalHttp ? extractCookieValue(cookie, LOCAL_HTTP_TEACHER_COOKIE) : undefined);
  const parts = value?.match(/^(\d{1,12})\.([\w-]{22})\.([\w-]{43})$/u);
  if (!parts || Number(parts[1]) <= Math.floor(now / 1000)) return false;
  return timingSafeEqual(Buffer.from(parts[3]), Buffer.from(signature(parts[1] + '.' + parts[2], config.key)));
}
