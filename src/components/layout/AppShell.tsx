import type { ReactNode } from 'react';
import { MobileNav } from '@/components/layout/MobileNav';
import { Sidebar } from '@/components/layout/Sidebar';
import { WORKSPACES, type WorkspaceId } from '@/workspaces/registry';

interface AppShellProps {
  activeId: WorkspaceId;
  onSelect: (id: WorkspaceId) => void;
  children: ReactNode;
}

export function AppShell({ activeId, onSelect, children }: AppShellProps) {
  return (
    <div className="relative flex min-h-dvh overflow-hidden bg-cosmic-950">
      <div aria-hidden="true" className="fixed inset-0 overflow-hidden">
        <div className="starfield absolute inset-0 opacity-70" />
        <div className="orb -left-40 -top-40 h-[32rem] w-[32rem] bg-electric-600/40" />
        <div className="orb -bottom-48 right-[-10rem] h-[30rem] w-[30rem] bg-nebula-600/40 [animation-delay:-6s]" />
        <div className="orb left-1/3 top-1/2 h-72 w-72 bg-gold-500/10 [animation-delay:-12s]" />
      </div>

      <Sidebar workspaces={WORKSPACES} activeId={activeId} onSelect={onSelect} />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <MobileNav workspaces={WORKSPACES} activeId={activeId} onSelect={onSelect} />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-12">
          {children}
        </main>
      </div>
    </div>
  );
}
