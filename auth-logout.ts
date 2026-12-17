import { database, json, clearCookie, readCookie, hashToken, rejectForeignOrigin } from './_shared/auth';

export default async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  const blocked = rejectForeignOrigin(request);
  if (blocked) return blocked;
  try {
    const token = readCookie(request);
    if (token) { const tokenHash = hashToken(token); await database()`DELETE FROM account_sessions WHERE token_hash = ${tokenHash}`; }
    return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
  } catch (error) { console.error('auth-logout failed', error); return json({ error: 'Unable to sign out right now.' }, 500); }
};
