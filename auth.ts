import { neon } from '@neondatabase/serverless';
import { randomBytes, createHash } from 'node:crypto';
export { hashPassword, verifyPassword, burnPasswordCheck } from './passwords';

const SESSION_COOKIE = 'nova_session';
const SESSION_DAYS = 30;

export function database() {
  const url = process.env.NETLIFY_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('Account database is not configured.');
  return neon(url);
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export function cookie(token: string, maxAge = SESSION_DAYS * 86400) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearCookie() { return cookie('', 0); }

export function readCookie(request: Request) {
  const raw = request.headers.get('cookie') || '';
  const entry = raw.split(';').map(v => v.trim()).find(v => v.startsWith(`${SESSION_COOKIE}=`));
  const value = entry ? entry.slice(SESSION_COOKIE.length + 1) : '';
  return value || null;
}

export function hashToken(token: string) { return createHash('sha256').update(token).digest('hex'); }

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await database()`INSERT INTO account_sessions (user_id, token_hash, expires_at) VALUES (${userId}, ${tokenHash}, ${expiresAt.toISOString()})`;
  return token;
}

export async function currentUser(request: Request) {
  const token = readCookie(request);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const rows = await database()`SELECT u.id, u.email, u.display_name AS "displayName", u.created_at AS "createdAt" FROM account_sessions s JOIN account_users u ON u.id = s.user_id WHERE s.token_hash = ${tokenHash} AND s.expires_at > NOW() LIMIT 1`;
  return (rows[0] as { id: string; email: string; displayName: string | null; createdAt: string } | undefined) || null;
}

/** True for C0/C1 control characters and line/paragraph separators. Postgres also rejects NUL outright. */
export function hasControlChars(value: string) {
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c <= 0x1f || (c >= 0x7f && c <= 0x9f) || c === 0x2028 || c === 0x2029) return true;
  }
  return false;
}

export function validEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && !hasControlChars(value) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * CSRF defence for state-changing routes, on top of SameSite=Lax cookies.
 * Browsers always send Origin on same-origin POSTs; Sec-Fetch-Site is the fallback.
 */
export function rejectForeignOrigin(request: Request): Response | null {
  const forbidden = () => json({ error: 'This request was blocked.' }, 403);
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      const allowed = new Set([new URL(request.url).host]);
      const host = request.headers.get('host');
      if (host) allowed.add(host);
      return allowed.has(new URL(origin).host) ? null : forbidden();
    } catch {
      return forbidden();
    }
  }
  const site = request.headers.get('sec-fetch-site');
  return site === 'same-origin' || site === 'none' ? null : forbidden();
}

/** Parse a small JSON object body; null when missing, oversized or malformed. */
export async function readJson(request: Request, maxBytes = 8192): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Only Netlify's own header is trusted. X-Forwarded-For is client-controlled (its first entry is
 * whatever the caller sent), so using it would let anyone dodge the per-IP rate limits. If the
 * header is ever missing, every caller shares one 'unknown' bucket: limits then bite harder
 * rather than disappearing.
 */
export function clientIp(request: Request) {
  const value = request.headers.get('x-nf-client-connection-ip')?.trim();
  return value && value.length <= 64 ? value : 'unknown';
}

export function bucketKey(value: string) { return createHash('sha256').update(value).digest('hex').slice(0, 32); }

/** Fixed-window counter in Postgres. Returns false once `limit` hits are used in the window. */
export async function rateLimit(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await database()`
    INSERT INTO rate_limits (bucket, window_started_at, hits) VALUES (${bucket}, NOW(), 1)
    ON CONFLICT (bucket) DO UPDATE SET
      hits = CASE WHEN rate_limits.window_started_at < NOW() - (${windowSeconds}::int * INTERVAL '1 second') THEN 1 ELSE rate_limits.hits + 1 END,
      window_started_at = CASE WHEN rate_limits.window_started_at < NOW() - (${windowSeconds}::int * INTERVAL '1 second') THEN NOW() ELSE rate_limits.window_started_at END
    RETURNING hits`;
  return Number(rows[0]?.hits ?? 1) <= limit;
}

export function tooManyRequests() {
  return json({ error: 'Too many attempts. Please wait a few minutes and try again.' }, 429, { 'Retry-After': '900' });
}
