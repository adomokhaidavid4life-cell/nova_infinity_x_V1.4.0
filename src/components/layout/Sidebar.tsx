import { Logo } from '@/components/brand/Logo';
import type { WorkspaceDefinition, WorkspaceId } from '@/workspaces/registry';

interface SidebarProps {
  workspaces: WorkspaceDefinition[];
  activeId: WorkspaceId;
  onSelect: (id: WorkspaceId) => void;
}

export function Sidebar({ workspaces, activeId, onSelect }: SidebarProps) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col gap-8 overflow-y-auto border-r border-white/10 bg-cosmic-900/70 p-6 backdrop-blur-xl lg:flex">
      <div className="px-2 pt-2">
        <Logo />
      </div>
      <nav aria-label="Workspaces" className="flex flex-col gap-1">
        <p className="px-3 pb-2 text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Workspaces</p>
        {workspaces.map((workspace) => {
          const active = workspace.id === activeId;
          const Icon = workspace.icon;
          return (
            <button
              key={workspace.id}
              type="button"
              onClick={() => onSelect(workspace.id)}
              aria-current={active ? 'page' : undefined}
              className={`group flex items-center gap-3 rounded-2xl px-3 py-3 text-left transition duration-200 ${
                active
                  ? 'bg-electric-500/15 text-electric-300 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.35)]'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-slate-50'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="flex-1 text-sm font-medium">{workspace.label}</span>
              {workspace.status === 'planned' && (
                <span className="rounded-full border border-gold-500/40 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-gold-300">
                  Soon
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
