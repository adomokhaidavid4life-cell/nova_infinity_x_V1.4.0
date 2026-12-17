import { database, json, cookie, verifyPassword, hashPassword, burnPasswordCheck, createSession, validEmail, rejectForeignOrigin, readJson, rateLimit, clientIp, bucketKey, tooManyRequests } from './_shared/auth';

export default async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  const blocked = rejectForeignOrigin(request);
  if (blocked) return blocked;
  try {
    const body = await readJson(request);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!validEmail(email) || !password || password.length > 128) return json({ error: 'Email or password is incorrect.' }, 401);
    if (!(await rateLimit(`login:ip:${clientIp(request)}`, 20, 900))) return tooManyRequests();
    if (!(await rateLimit(`login:email:${bucketKey(email)}`, 8, 900))) return tooManyRequests();
    const sql = database();
    const rows = await sql`SELECT id, email, display_name AS "displayName", created_at AS "createdAt", password_hash FROM account_users WHERE email = ${email} LIMIT 1`;
    const user = rows[0];
    if (!user) { await burnPasswordCheck(password); return json({ error: 'Email or password is incorrect.' }, 401); }
    const check = await verifyPassword(password, user.password_hash as string);
    if (!check.ok) return json({ error: 'Email or password is incorrect.' }, 401);
    if (check.needsRehash) {
      const upgraded = await hashPassword(password);
      await sql`UPDATE account_users SET password_hash = ${upgraded}, updated_at = NOW() WHERE id = ${user.id}`;
    }
    await sql`DELETE FROM account_sessions WHERE expires_at < NOW()`;
    const token = await createSession(user.id as string);
    return json({ user: { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt } }, 200, { 'Set-Cookie': cookie(token) });
  } catch (error) {
    console.error('auth-login failed', error);
    return json({ error: 'Sign in is temporarily unavailable. Please try again.' }, 500);
  }
};
