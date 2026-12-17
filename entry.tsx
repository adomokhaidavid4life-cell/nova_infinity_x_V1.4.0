import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ProtectedApp } from './ProtectedApp';
import type { ProtectedHandle, ProtectedProps } from './types';

/** Entry point of the protected bundle. It brings its own copy of React and renders into its own root. */
export function mount(container: HTMLElement, props: ProtectedProps): ProtectedHandle {
  const root = createRoot(container);
  root.render(<StrictMode><ProtectedApp {...props} /></StrictMode>);
  return { unmount: () => root.unmount() };
}
