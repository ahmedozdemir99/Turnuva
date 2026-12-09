import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const TEACHER_COOKIE = '__Host-oyun-ogretmen';
export const TEACHER_TTL = 8 * 60 * 60;
const digest = (value: string) => createHash('sha256').update(value).digest();
// The memorable password is never used as the signing key. Rotate both together.
function parseConfig(config: string | undefined) {
  const parts=config?.match(/^([!-9;-~]{10,64}):([\w-]{43})$/u);
  return parts ? {password:parts[1],key:parts[2]} : undefined;
}
export const teacherConfigured = (secret: string | undefined): secret is string => Boolean(parseConfig(secret));
export function matchesTeacherSecret(candidate: unknown, secret: string | undefined) {
  const config=parseConfig(secret);
  return Boolean(config && typeof candidate === 'string' && candidate.length <= 128 &&
    timingSafeEqual(digest(candidate), digest(config.password)));
}
function signature(payload: string, secret: string) {
  return createHmac('sha256', secret).update('oyun-kulubu:teacher-session:v1:').update(payload).digest('base64url');
}
export function createTeacherCookie(secret: string, now = Date.now()) {
  const config=parseConfig(secret);
  if(!config)throw new Error('Teacher session secret unavailable');
  const payload = `${Math.floor(now / 1000) + TEACHER_TTL}.${randomBytes(16).toString('base64url')}`;
  return cookieHeader(payload + '.' + signature(payload, config.key), TEACHER_TTL);
}
export function cookieHeader(value = '', age = 0) {
  return `${TEACHER_COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
}
export function hasTeacherSession(cookie: string | undefined, secret: string | undefined, now = Date.now()) {
  const config=parseConfig(secret);
  if (!config || !cookie) return false;
  const value = cookie.split(';').map(s => s.trim()).find(s => s.startsWith(TEACHER_COOKIE+'='))?.slice(TEACHER_COOKIE.length + 1);
  const parts = value?.match(/^(\d{1,12})\.([\w-]{22})\.([\w-]{43})$/u);
  if (!parts || Number(parts[1]) <= Math.floor(now / 1000)) return false;
  return timingSafeEqual(Buffer.from(parts[3]), Buffer.from(signature(parts[1] + '.' + parts[2], config.key)));
}
