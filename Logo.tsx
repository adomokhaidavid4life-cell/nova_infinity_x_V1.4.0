import { Infinity as InfinityIcon } from 'lucide-react';

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-electric-400 to-nebula-500 shadow-[0_0_24px_-4px_rgba(56,189,248,0.6)]">
        <InfinityIcon className="h-6 w-6 text-cosmic-950" strokeWidth={2.5} aria-hidden="true" />
      </div>
      <div className="leading-none">
        <p className="font-math text-base tracking-[0.2em] text-slate-50">NOVA INFINITY</p>
        <p className="mt-1 font-sans text-xs font-semibold tracking-[0.4em] text-gold-400">X</p>
      </div>
    </div>
  );
}
