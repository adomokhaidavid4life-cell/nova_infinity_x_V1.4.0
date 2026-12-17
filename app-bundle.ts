import { currentUser, json } from './_shared/auth';
import { buildAccountState, loadEntitlements, refreshStaleEntitlements } from './_shared/entitlement-store';
import { workspacesSource } from './_generated/workspaces-source';

/**
 * Serves the compiled calculator and mathematics code, but only to a signed-in account whose plan is active
 * right now. The code is not part of the public site, so there is nothing to find or guess without paying.
 */
export default async (request: Request) => {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
  try {
    const user = await currentUser(request);
    if (!user) return json({ error: 'Sign in to open the app.' }, 401);
    let rows = await loadEntitlements(user.id);
    if (await refreshStaleEntitlements(rows)) rows = await loadEntitlements(user.id);
    if (!buildAccountState(rows).access.hosted) return json({ error: 'An active plan is required.' }, 403);
    if (!workspacesSource) {
      console.error('app-bundle: the protected bundle was not built into this function');
      return json({ error: 'The app is temporarily unavailable.' }, 500);
    }
    return new Response(workspacesSource, {
      status: 200,
      headers: {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        Vary: 'Cookie',
      },
    });
  } catch (error) {
    console.error('app-bundle failed', error);
    return json({ error: 'Unable to open the app right now.' }, 500);
  }
};
