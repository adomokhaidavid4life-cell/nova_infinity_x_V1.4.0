import { useState } from 'react';
import type { KeyAction } from './calculatorState';
import {
  FUNCTION_TABS,
  MEMORY_KEYS,
  NUMBER_PAD_KEYS,
  EQUALS_KEY,
  type KeyDefinition,
  type KeyTone,
} from './keypadLayout';

interface KeypadProps {
  onPress: (action: KeyAction) => void;
}

const KEY_BASE =
  'flex items-center justify-center rounded-2xl font-math transition duration-150 ease-out active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-300';

const TONE_CLASSES: Record<Exclude<KeyTone, 'equals'>, string> = {
  fn: 'h-12 border border-white/10 bg-white/[0.04] text-sm text-electric-300 hover:bg-white/[0.1] sm:h-14 sm:text-base',
  digit: 'h-14 bg-white/[0.08] text-xl font-medium text-slate-50 hover:bg-white/[0.14] sm:h-16 sm:text-2xl',
  operator: 'h-14 bg-electric-500/15 text-xl text-electric-300 hover:bg-electric-500/25 sm:h-16 sm:text-2xl',
  utility: 'h-14 bg-danger-500/15 text-base font-medium text-danger-400 hover:bg-danger-500/25 sm:h-16',
  memory: 'h-10 bg-nebula-500/10 text-xs font-semibold tracking-wide text-nebula-300 hover:bg-nebula-500/20 sm:h-11 sm:text-sm',
  accent: 'h-14 border border-gold-500/30 bg-gold-500/10 text-base font-medium text-gold-300 hover:bg-gold-500/20 sm:h-16 sm:text-lg',
};

const EQUALS_CLASSES =
  'h-14 w-full animate-glow bg-gold-500 text-2xl font-semibold text-cosmic-950 hover:bg-gold-400 active:bg-gold-600 sm:h-16';

function KeyButton({ keyDef, onPress }: { keyDef: KeyDefinition; onPress: (action: KeyAction) => void }) {
  const toneClass = keyDef.tone === 'equals' ? EQUALS_CLASSES : TONE_CLASSES[keyDef.tone];
  return (
    <button
      type="button"
      aria-label={keyDef.ariaLabel ?? keyDef.label}
      onClick={() => onPress(keyDef.action)}
      className={`${KEY_BASE} ${toneClass}`}
    >
      {keyDef.label}
    </button>
  );
}

export function Keypad({ onPress }: KeypadProps) {
  const [tabIndex, setTabIndex] = useState(0);
  const activeTab = FUNCTION_TABS[tabIndex];

  return (
    <section aria-label="Keypad" className="glass space-y-4 p-4 sm:p-5">
      <div className="grid grid-cols-4 gap-2">
        {MEMORY_KEYS.map((key) => (
          <KeyButton key={key.id} keyDef={key} onPress={onPress} />
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-cosmic-900/70 p-1">
        <div role="tablist" aria-label="Function groups" className="grid grid-cols-4 gap-1">
          {FUNCTION_TABS.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`function-tab-${tab.id}`}
              aria-selected={index === tabIndex}
              aria-controls="function-panel"
              onClick={() => setTabIndex(index)}
              className={`rounded-xl py-2 text-xs font-semibold uppercase tracking-wider transition duration-200 sm:text-sm ${
                index === tabIndex ? 'bg-electric-500/25 text-electric-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div
        role="tabpanel"
        id="function-panel"
        aria-labelledby={`function-tab-${activeTab.id}`}
        className="space-y-3"
      >
        <div className="grid grid-cols-4 gap-2">
          {activeTab.keys.map((key) => (
            <KeyButton key={key.id} keyDef={key} onPress={onPress} />
          ))}
        </div>
        <p className="text-xs leading-relaxed text-slate-400">{activeTab.hint}</p>
      </div>

      <div className="grid grid-cols-4 gap-2 border-t border-white/10 pt-4">
        {NUMBER_PAD_KEYS.map((key) => (
          <KeyButton key={key.id} keyDef={key} onPress={onPress} />
        ))}
      </div>

      <KeyButton keyDef={EQUALS_KEY} onPress={onPress} />
    </section>
  );
}
