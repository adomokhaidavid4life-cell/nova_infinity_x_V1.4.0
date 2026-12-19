import { useState, type FormEvent } from 'react';
import { Atom, KeyRound } from 'lucide-react';
import { PLANS } from '@/config/products';
import { authApi } from './api';
import { AccountMenu } from './AccountMenu';
import type { AccountState, AccountUser } from './types';

interface PaywallProps {
  user: AccountUser;
  account: AccountState;
  onAccount: (state: AccountState) => void;
  onSignOut: () => void;
}

export function Paywall({ user, account, onAccount, onSignOut }: PaywallProps) {
  const [licenceKey, setLicenceKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function activate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const state = await authApi.activateLicence(licenceKey.trim());
      setLicenceKey('');
      onAccount(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate this licence.');
    } finally {
      setBusy(false);
    }
  }

  const sourceOnly = account.access.source && !account.access.hosted;

  return (
    <main className="relative min-h-dvh overflow-hidden bg-cosmic-950 px-4 pb-16 pt-6 text-slate-100 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 starfield opacity-70" />
      <div className="relative z-10 mx-auto w-full max-w-5xl">
        <div className="mb-6 flex items-center gap-3 pt-[env(safe-area-inset-top)]">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-slate-950"><Atom size={23} /></div>
          <div><p className="text-sm font-black tracking-[.2em]">NOVA</p><p className="text-[10px] tracking-[.18em] text-slate-400">INFINITY X</p></div>
        </div>
        <AccountMenu user={user} account={account} onSignOut={onSignOut} />

        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Choose how to unlock Nova Infinity X</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">There is no free trial. Buy on Gumroad, then enter the licence key from your receipt below to link it to this account.</p>
        {sourceOnly && <p className="mt-4 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-sm text-slate-200">Your Source Code purchase is linked. It is downloaded from Gumroad and does not include hosted access. The Complete Bundle or a Hosted plan unlocks this app.</p>}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLANS.map(plan => (
            <div key={plan.code} className="flex flex-col rounded-2xl border border-white/10 bg-slate-950/60 p-5">
              <h2 className="text-base font-semibold text-white">{plan.name}</h2>
              <p className="mt-2"><span className="text-3xl font-semibold">{plan.priceLabel}</span> <span className="text-sm text-slate-400">{plan.cadence}</span></p>
              <p className="mt-3 flex-1 text-sm leading-6 text-slate-400">{plan.blurb}</p>
              {plan.purchaseUrl
                ? <a href={plan.purchaseUrl} target="_blank" rel="noopener noreferrer" className="mt-5 rounded-xl bg-white px-4 py-3 text-center text-sm font-bold text-slate-950 transition hover:bg-electric-100">Buy on Gumroad</a>
                : <span className="mt-5 rounded-xl border border-white/10 px-4 py-3 text-center text-sm text-slate-500">Checkout link not configured</span>}
            </div>
          ))}
        </div>

        <section className="mt-10 rounded-2xl border border-white/10 bg-slate-950/60 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><KeyRound size={18} /> Already purchased?</h2>
          <p className="mt-2 text-sm text-slate-400">Paste the licence key from your Gumroad receipt email. Each key can be linked to one account.</p>
          <form onSubmit={activate} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input value={licenceKey} onChange={e => setLicenceKey(e.target.value)} required maxLength={80} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" aria-label="Licence key" className="auth-input flex-1 font-mono text-sm" />
            <button disabled={busy} className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-electric-100 disabled:cursor-wait disabled:opacity-60">{busy ? 'Checking…' : 'Activate licence'}</button>
          </form>
          {error && <p role="alert" className="mt-3 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</p>}
        </section>
      </div>
    </main>
  );
}
