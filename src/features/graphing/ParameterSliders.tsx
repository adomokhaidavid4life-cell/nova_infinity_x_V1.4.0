import { Pause, Play } from 'lucide-react';
import { useState } from 'react';
import type { ParameterSettings } from '@/graphing/parameters';

const BOX_CLASS =
  'w-full min-w-0 rounded-lg border border-white/10 bg-cosmic-900/80 px-2 py-1.5 font-math text-sm text-slate-50 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30';

interface NumberBoxProps {
  value: number;
  label: string;
  onCommit: (value: number) => void;
}

/** A number field that lets you type freely (for example a lone minus sign) and applies each valid number as you go. */
function NumberBox({ value, label, onCommit }: NumberBoxProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="decimal"
      step="any"
      aria-label={label}
      value={draft ?? String(Number(value.toFixed(4)))}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        const parsed = Number(text);
        if (text.trim() !== '' && Number.isFinite(parsed)) onCommit(parsed);
      }}
      onBlur={() => setDraft(null)}
      className={BOX_CLASS}
    />
  );
}

interface ParameterSlidersProps {
  parameters: readonly ParameterSettings[];
  onValue: (name: string, value: number) => void;
  onRange: (name: string, min: number, max: number) => void;
  onTogglePlaying: (name: string) => void;
}

/** One slider per parameter of a function, with a typed value, an animate button and an editable range. */
export function ParameterSliders({ parameters, onValue, onRange, onTogglePlaying }: ParameterSlidersProps) {
  return (
    <div className="flex flex-col gap-3 border-t border-white/10 pt-3">
      {parameters.map((parameter) => (
        <div key={parameter.name} className="flex flex-col gap-2">
          <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_4.75rem_2.25rem] items-center gap-2">
            <span className="font-math text-base italic text-slate-300">{parameter.name}</span>
            <input
              type="range"
              min={parameter.min}
              max={parameter.max}
              step="any"
              value={parameter.value}
              aria-label={`Parameter ${parameter.name}`}
              onChange={(event) => onValue(parameter.name, Number(event.target.value))}
              className="h-1.5 w-full min-w-0 cursor-pointer accent-electric-400"
            />
            <NumberBox value={parameter.value} label={`Value of ${parameter.name}`} onCommit={(value) => onValue(parameter.name, value)} />
            <button
              type="button"
              onClick={() => onTogglePlaying(parameter.name)}
              aria-pressed={parameter.playing}
              aria-label={`${parameter.playing ? 'Stop animating' : 'Animate'} ${parameter.name}`}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                parameter.playing ? 'border-electric-400/60 bg-electric-500/20 text-electric-200' : 'border-white/10 text-slate-400 hover:border-white/20 hover:text-slate-100'
              }`}
            >
              {parameter.playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          <details className="text-xs text-slate-500">
            <summary className="cursor-pointer select-none hover:text-slate-300">Range of {parameter.name}</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                Minimum
                <NumberBox value={parameter.min} label={`Minimum of ${parameter.name}`} onCommit={(min) => onRange(parameter.name, min, parameter.max)} />
              </label>
              <label className="flex flex-col gap-1">
                Maximum
                <NumberBox value={parameter.max} label={`Maximum of ${parameter.name}`} onCommit={(max) => onRange(parameter.name, parameter.min, max)} />
              </label>
            </div>
          </details>
        </div>
      ))}
    </div>
  );
}
