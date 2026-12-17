import { currentUser, json } from './_shared/auth';
import { buildAccountState, loadEntitlements, refreshStaleEntitlements } from './_shared/entitlement-store';

export default async (request: Request) => {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
  try {
    const user = await currentUser(request);
    if (!user) return json({ error: 'Sign in to view your plan.' }, 401);
    let rows = await loadEntitlements(user.id);
    if (await refreshStaleEntitlements(rows)) rows = await loadEntitlements(user.id);
    return json(buildAccountState(rows));
  } catch (error) {
    console.error('entitlements-me failed', error);
    return json({ error: 'Unable to check your plan right now.' }, 500);
  }
};
