import { useEffect, useState } from 'react';
import { AuthGate, AuthLoading } from '@/auth/AuthGate';
import { Paywall } from '@/auth/Paywall';
import { ProtectedHost } from '@/protected/ProtectedHost';
import { authApi } from '@/auth/api';
import type { AccountState, AccountUser } from '@/auth/types';

function App() {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [account, setAccount] = useState<AccountState | null>(null);
  const [accountError, setAccountError] = useState('');
  const [checking, setChecking] = useState(true);
  const userId = user?.id ?? null;

  useEffect(() => {
    let alive = true;
    authApi.me().then(result => { if (alive) setUser(result.user); })
      .catch(() => { if (alive) setUser(null); })
      .finally(() => { if (alive) setChecking(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!userId) { setAccount(null); setAccountError(''); return; }
    let alive = true;
    setAccountError('');
    authApi.entitlements()
      .then(state => { if (alive) setAccount(state); })
      .catch(error => { if (alive) setAccountError(error instanceof Error ? error.message : 'Unable to check your plan.'); });
    return () => { alive = false; };
  }, [userId]);

  async function signOut() {
    try { await authApi.logout(); } finally { setUser(null); setAccount(null); }
  }

  function retryAccount() {
    setAccountError('');
    authApi.entitlements().then(setAccount).catch(error => setAccountError(error instanceof Error ? error.message : 'Unable to check your plan.'));
  }

  if (checking) return <AuthLoading />;
  if (!user) return <AuthGate onAuthenticated={setUser} />;
  if (accountError) {
    return <div className="grid min-h-dvh place-items-center bg-cosmic-950 px-4 text-center text-slate-100">
      <div className="max-w-sm"><p role="alert" className="text-sm text-rose-200">{accountError}</p>
        <div className="mt-5 flex justify-center gap-3">
          <button type="button" onClick={retryAccount} className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-950">Try again</button>
          <button type="button" onClick={signOut} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300">Sign out</button>
        </div></div>
    </div>;
  }
  if (!account) return <AuthLoading />;
  if (!account.access.hosted) return <Paywall user={user} account={account} onAccount={setAccount} onSignOut={signOut} />;

  return <ProtectedHost user={user} account={account} onSignOut={signOut} />;
}
export default App;
