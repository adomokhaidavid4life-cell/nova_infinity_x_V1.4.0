import { Sparkles } from 'lucide-react';
import type { WorkspaceDefinition } from '@/workspaces/registry';

interface PlannedWorkspaceProps {
  workspace: WorkspaceDefinition;
}

export function PlannedWorkspace({ workspace }: PlannedWorkspaceProps) {
  const Icon = workspace.icon;
  return (
    <section className="animate-fade-up mx-auto w-full max-w-2xl">
      <div className="glass p-6 sm:p-10">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-electric-500/15 text-electric-300">
            <Icon className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-gold-300">Engine in progress</p>
            <h1 className="mt-1 font-math text-3xl text-slate-50">{workspace.label}</h1>
          </div>
        </div>

        <p className="mt-6 leading-relaxed text-slate-300">{workspace.description}</p>

        <div className="mt-8 rounded-2xl border border-white/10 bg-cosmic-900/60 p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
            <Sparkles className="h-4 w-4 text-gold-400" aria-hidden="true" />
            Planned capabilities
          </div>
          <ul className="mt-4 space-y-3">
            {workspace.capabilities?.map((capability) => (
              <li key={capability} className="flex gap-3 text-sm leading-relaxed text-slate-300">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-electric-400" aria-hidden="true" />
                {capability}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
