import { TABS, type TabConfig, type TabId } from './calculusConfig';

interface CalculusTabsProps {
  active: TabId;
  onChange: (tab: TabId) => void;
}

export function CalculusTabs({ active, onChange }: CalculusTabsProps) {
  return (
    <div role="tablist" aria-label="Calculus topics" className="glass flex gap-1 overflow-x-auto p-1.5">
      {TABS.map((tab: TabConfig) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`calculus-tab-${tab.id}`}
            aria-selected={selected}
            aria-controls="calculus-panel"
            onClick={() => onChange(tab.id)}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium transition duration-200 ${
              selected
                ? 'bg-electric-500 text-cosmic-950 shadow-lg shadow-electric-500/30'
                : 'text-slate-300 hover:bg-white/5 hover:text-slate-50'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
