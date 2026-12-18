import { Logo } from '@/components/brand/Logo';
import type { WorkspaceDefinition, WorkspaceId } from '@/workspaces/registry';

interface MobileNavProps {
  workspaces: WorkspaceDefinition[];
  activeId: WorkspaceId;
  onSelect: (id: WorkspaceId) => void;
}

export function MobileNav({ workspaces, activeId, onSelect }: MobileNavProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-cosmic-950/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
      <div className="px-4 pb-3 pt-4">
        <Logo />
      </div>
      <nav aria-label="Workspaces" className="flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {workspaces.map((workspace) => {
          const active = workspace.id === activeId;
          const Icon = workspace.icon;
          return (
            <button
              key={workspace.id}
              type="button"
              onClick={() => onSelect(workspace.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition duration-200 active:scale-95 ${
                active
                  ? 'bg-electric-400 text-cosmic-950 shadow-[0_0_20px_-4px_rgba(56,189,248,0.7)]'
                  : 'border border-white/10 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {workspace.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
