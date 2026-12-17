import { useState, type FormEvent } from 'react';
import { ChevronDown, LogOut, UserRound } from 'lucide-react';
import { authApi } from './api';
import type { AccountState, AccountUser } from './types';

interface AccountMenuProps {
  user: AccountUser;
  account: AccountState | null;
  onSignOut: () => void;
}

function describeExpiry(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function AccountMenu({ user, account, onSignOut }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await authApi.changePassword(current, next);
      setCurrent('');
      setNext('');
      setMessage({ kind: 'ok', text: 'Password changed. Other devices have been signed out.' });
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to change your password.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-7 rounded-2xl border border-white/10 bg-white/[.035]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-electric-200"><UserRound size={17} /></div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{user.displayName || user.email}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/5 hover:text-white">
            Account <ChevronDown size={14} className={open ? 'rotate-180 transition' : 'transition'} />
          </button>
          <button type="button" onClick={onSignOut} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/5 hover:text-white"><LogOut size={14} /> Sign out</button>
        </div>
      </div>
      {open && (
        <div className="grid gap-6 border-t border-white/10 px-4 py-5 md:grid-cols-2">
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[.18em] text-slate-400">Your plans</h3>
            {account && account.entitlements.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {account.entitlements.map(item => {
                  const expiry = describeExpiry(item.expiresAt);
                  return (
                    <li key={item.id} className="rounded-xl border border-white/10 bg-white/[.03] px-3 py-2.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-white">{item.productName}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.active ? 'bg-emerald-400/15 text-emerald-200' : 'bg-rose-400/15 text-rose-200'}`}>{item.active ? 'Active' : item.status}</span>
                      </div>
                      {expiry && <p className="mt-1 text-xs text-slate-400">{item.active ? 'Renews or ends' : 'Ended'}: {expiry}</p>}
                      {!item.active && item.reason && <p className="mt-1 text-xs text-slate-400">{item.reason}</p>}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-3 text-sm text-slate-400">No purchases are linked to this account.</p>}
          </section>
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[.18em] text-slate-400">Change password</h3>
            <form onSubmit={changePassword} className="mt-3 space-y-3">
              <input type="password" autoComplete="current-password" required maxLength={128} value={current} onChange={e => setCurrent(e.target.value)} placeholder="Current password" aria-label="Current password" className="auth-input" />
              <input type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={next} onChange={e => setNext(e.target.value)} placeholder="New password (10+ characters)" aria-label="New password" className="auth-input" />
              {message && <p role="alert" className={`text-sm ${message.kind === 'ok' ? 'text-emerald-300' : 'text-rose-200'}`}>{message.text}</p>}
              <button disabled={busy} className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-electric-100 disabled:cursor-wait disabled:opacity-60">{busy ? 'Please wait…' : 'Update password'}</button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
