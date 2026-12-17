import { currentUser, json } from './_shared/auth';

export default async (request: Request) => {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
  try { return json({ user: await currentUser(request) }); }
  catch (error) { console.error('auth-me failed', error); return json({ error: 'Unable to check your account right now.' }, 500); }
};
