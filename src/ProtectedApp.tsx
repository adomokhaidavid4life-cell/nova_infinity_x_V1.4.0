import { useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { AlgebraWorkspace } from '@/features/algebra/AlgebraWorkspace';
import { CalculatorWorkspace } from '@/features/calculator/CalculatorWorkspace';
import { CalculusWorkspace } from '@/features/calculus/CalculusWorkspace';
import { GraphingWorkspace } from '@/features/graphing/GraphingWorkspace';
import { ComplexWorkspace } from '@/features/complex/ComplexWorkspace';
import { LinearWorkspace } from '@/features/linear/LinearWorkspace';
import { NumericsWorkspace } from '@/features/numerics/NumericsWorkspace';
import { SeriesWorkspace } from '@/features/series/SeriesWorkspace';
import { PlannedWorkspace } from '@/workspaces/PlannedWorkspace';
import { WORKSPACES, type WorkspaceId } from '@/workspaces/registry';
import { AccountMenu } from '@/auth/AccountMenu';
import type { ProtectedProps } from './types';

/**
 * The paid application: every workspace and all the mathematics. This module graph is built into a separate
 * bundle that is NOT part of the public site. The server only sends it to a signed-in account with an active plan.
 */
export function ProtectedApp({ user, account, onSignOut }: ProtectedProps) {
  const [activeId, setActiveId] = useState<WorkspaceId>('calculator');
  const workspace = WORKSPACES.find(item => item.id === activeId) ?? WORKSPACES[0];
  return <AppShell activeId={workspace.id} onSelect={setActiveId}>
    <AccountMenu user={user} account={account} onSignOut={onSignOut} />
    <div key={workspace.id}>
      {workspace.id === 'calculator' && <CalculatorWorkspace />}
      {workspace.id === 'algebra' && <AlgebraWorkspace />}
      {workspace.id === 'calculus' && <CalculusWorkspace />}
      {workspace.id === 'graphing' && <GraphingWorkspace />}
      {workspace.id === 'complex' && <ComplexWorkspace />}
      {workspace.id === 'linear' && <LinearWorkspace />}
      {workspace.id === 'numerics' && <NumericsWorkspace />}
      {workspace.id === 'sequences' && <SeriesWorkspace />}
      {workspace.status === 'planned' && <PlannedWorkspace workspace={workspace} />}
    </div>
  </AppShell>;
}
