import { randomUUID } from 'node:crypto';
import { database, json, hasControlChars, cookie, hashPassword, createSession, validEmail, rejectForeignOrigin, readJson, rateLimit, clientIp, tooManyRequests } from './_shared/auth';

export default async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  const blocked = rejectForeignOrigin(request);
  if (blocked) return blocked;
  try {
    const body = await readJson(request);
    if (!body) return json({ error: 'Invalid request.' }, 400);
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!displayName || displayName.length > 70 || hasControlChars(displayName)) return json({ error: 'Enter a display name of 1 to 70 characters.' }, 400);
    if (!validEmail(email)) return json({ error: 'Enter a valid email address.' }, 400);
    if (password.length < 10 || password.length > 128) return json({ error: 'Your password must contain 10 to 128 characters.' }, 400);
    if (!(await rateLimit(`register:ip:${clientIp(request)}`, 10, 3600))) return tooManyRequests();
    const sql = database();
    const passwordHash = await hashPassword(password);
    const id = randomUUID();
    const inserted = await sql`INSERT INTO account_users (id, email, display_name, password_hash) VALUES (${id}, ${email}, ${displayName}, ${passwordHash}) ON CONFLICT (email) DO NOTHING RETURNING id, email, display_name AS "displayName", created_at AS "createdAt"`;
    if (!inserted.length) return json({ error: 'An account with this email already exists. Sign in instead.' }, 409);
    const token = await createSession(id);
    return json({ user: inserted[0] }, 201, { 'Set-Cookie': cookie(token) });
  } catch (error) {
    console.error('auth-register failed', error);
    return json({ error: 'Registration is temporarily unavailable. Please try again.' }, 500);
  }
};
