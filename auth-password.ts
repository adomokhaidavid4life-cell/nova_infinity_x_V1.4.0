import { database, json, currentUser, hashPassword, verifyPassword, readCookie, hashToken, rejectForeignOrigin, readJson, rateLimit, tooManyRequests } from './_shared/auth';

export default async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  const blocked = rejectForeignOrigin(request);
  if (blocked) return blocked;
  try {
    const user = await currentUser(request);
    if (!user) return json({ error: 'Sign in to change your password.' }, 401);
    if (!(await rateLimit(`password:user:${user.id}`, 5, 900))) return tooManyRequests();
    const body = await readJson(request);
    const current = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const next = typeof body?.newPassword === 'string' ? body.newPassword : '';
    if (next.length < 10 || next.length > 128) return json({ error: 'Your new password must contain 10 to 128 characters.' }, 400);
    if (next === current) return json({ error: 'Choose a password different from the current one.' }, 400);
    const sql = database();
    const rows = await sql`SELECT password_hash FROM account_users WHERE id = ${user.id} LIMIT 1`;
    const stored = rows[0]?.password_hash as string | undefined;
    if (!stored || !current || current.length > 128 || !(await verifyPassword(current, stored)).ok) {
      return json({ error: 'Your current password is incorrect.' }, 403);
    }
    const hash = await hashPassword(next);
    const keepToken = hashToken(readCookie(request) || '');
    await sql`UPDATE account_users SET password_hash = ${hash}, updated_at = NOW() WHERE id = ${user.id}`;
    // Sign out every other device; keep this one.
    await sql`DELETE FROM account_sessions WHERE user_id = ${user.id} AND token_hash <> ${keepToken}`;
    return json({ ok: true });
  } catch (error) {
    console.error('auth-password failed', error);
    return json({ error: 'Unable to change your password right now.' }, 500);
  }
};
