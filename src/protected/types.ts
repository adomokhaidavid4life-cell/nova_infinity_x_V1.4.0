import type { AccountState, AccountUser } from '@/auth/types';

/** What the public shell hands to the protected application. */
export interface ProtectedProps {
  user: AccountUser;
  account: AccountState;
  onSignOut: () => void | Promise<void>;
}
export interface ProtectedHandle { unmount: () => void }
export interface ProtectedModule {
  mount: (container: HTMLElement, props: ProtectedProps) => ProtectedHandle;
}
