import { useEffect, useRef, useState } from 'react';
import { AuthLoading } from '@/auth/AuthGate';
import type { ProtectedHandle, ProtectedModule, ProtectedProps } from './types';

/** Served by a Netlify Function that checks the session and an active plan on every request. */
const BUNDLE_URL = '/api/app/workspaces.js';

function loadProtectedModule(): Promise<ProtectedModule> {
  // In development the protected code is imported directly. In a production build `import.meta.env.DEV` is the
  // constant `false`, so this branch (and the protected code it names) is removed from the public bundle.
  if (import.meta.env.DEV) return import('./entry');
  return import(/* @vite-ignore */ BUNDLE_URL) as Promise<ProtectedModule>;
}

export function ProtectedHost(props: ProtectedProps) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const userId = props.user.id;

  useEffect(() => {
    let alive = true;
    let handle: ProtectedHandle | null = null;
    setState('loading');
    loadProtectedModule()
      .then(module => {
        if (!alive || !container.current) return;
        handle = module.mount(container.current, {
          user: latest.current.user,
          account: latest.current.account,
          onSignOut: () => latest.current.onSignOut(),
        });
        setState('ready');
      })
      .catch(() => { if (alive) setState('error'); });
    return () => {
      alive = false;
      const mounted = handle;
      // Unmounting a second React root while this one is committing is not allowed, so defer it.
      if (mounted) queueMicrotask(() => mounted.unmount());
    };
  }, [attempt, userId]);

  return <>
    <div ref={container} />
    {state === 'loading' && <AuthLoading />}
    {state === 'error' && <div className="grid min-h-dvh place-items-center bg-cosmic-950 px-4 text-center text-slate-100">
      <div className="max-w-sm">
        <p role="alert" className="text-sm text-rose-200">We could not open your workspace. Check your connection and try again, or sign out and back in.</p>
        <div className="mt-5 flex justify-center gap-3">
          <button type="button" onClick={() => setAttempt(n => n + 1)} className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-950">Try again</button>
          <button type="button" onClick={() => { void props.onSignOut(); }} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300">Sign out</button>
        </div>
      </div>
    </div>}
  </>;
}
