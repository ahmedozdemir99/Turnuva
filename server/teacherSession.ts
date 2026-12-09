import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const TEACHER_COOKIE = '__Host-oyun-ogretmen';
export const TEACHER_TTL = 8 * 60 * 60;
const digest = (value: string) => createHash('sha256').update(value).digest();
const isSecret = (secret: string | undefined): secret is string => Boolean(secret && /^[\w-]{32,128}$/u.test(secret));
export const teacherConfigured = isSecret;
export function matchesTeacherSecret(candidate: unknown, secret: string | undefined) {
  return isSecret(secret) && typeof candidate === 'string' && candidate.length <= 128 &&
    timingSafeEqual(digest(candidate.trim()), digest(secret));
}
function signature(payload: string, secret: string) {
  return createHmac('sha256', secret).update('oyun-kulubu:teacher-session:v1:').update(payload).digest('base64url');
}
export function createTeacherCookie(secret: string, now = Date.now()) {
  const payload = `${Math.floor(now / 1000) + TEACHER_TTL}.${randomBytes(16).toString('base64url')}`;
  return cookieHeader(payload + '.' + signature(payload, secret), TEACHER_TTL);
}
export function cookieHeader(value = '', age = 0) {
  return `${TEACHER_COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
}
export function hasTeacherSession(cookie: string | undefined, secret: string | undefined, now = Date.now()) {
  if (!isSecret(secret) || !cookie) return false;
  const value = cookie.split(';').map(s => s.trim()).find(s => s.startsWith(TEACHER_COOKIE+'='))?.slice(TEACHER_COOKIE.length + 1);
  const parts = value?.match(/^(\d{1,12})\.([\w-]{22})\.([\w-]{43})$/u);
  if (!parts || Number(parts[1]) <= Math.floor(now / 1000)) return false;
  return timingSafeEqual(Buffer.from(parts[3]), Buffer.from(signature(parts[1] + '.' + parts[2], secret)));
}
