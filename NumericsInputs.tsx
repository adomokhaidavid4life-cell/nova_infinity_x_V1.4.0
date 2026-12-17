import { Play } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { TextField } from '@/components/ui/TextField';
import type { NumericsInputs, NumericsOperation } from '@/numerics';
import { FIELD_PLACEHOLDERS, FUNCTION_HINT, OPERATION_EXAMPLES, OPERATION_FIELDS, fieldLabel, type NumericsExample, type NumericsField } from './numericsConfig';

interface NumericsInputsPanelProps {
  operation: NumericsOperation;
  inputs: NumericsInputs;
  onChange: <K extends keyof NumericsInputs>(key: K, value: NumericsInputs[K]) => void;
  onExample: (example: NumericsExample) => void;
  onRun: () => void;
}

const FIELD_KEYS: Record<NumericsField, keyof NumericsInputs> = {
  f: 'f',
  a: 'a',
  b: 'b',
  x0: 'x0',
  x1: 'x1',
  tolerance: 'tolerance',
  maxIterations: 'maxIterations',
  panels: 'panels',
};

export function NumericsInputsPanel({ operation, inputs, onChange, onExample, onRun }: NumericsInputsPanelProps) {
  const fields = OPERATION_FIELDS[operation];
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onRun();
    }
  };
  const render = (field: NumericsField) => (
    <TextField
      key={field}
      label={fieldLabel(field, operation)}
      value={inputs[FIELD_KEYS[field]]}
      placeholder={FIELD_PLACEHOLDERS[field]}
      onChange={(value) => onChange(FIELD_KEYS[field], value)}
      onKeyDown={handleKeyDown}
      hint={field === 'f' ? FUNCTION_HINT : undefined}
    />
  );
  const others = fields.filter((field) => field !== 'f');

  return (
    <div className="glass flex flex-col gap-5 p-4 sm:p-6">
      {fields.includes('f') && render('f')}
      <div className="grid gap-5 sm:grid-cols-2">{others.map(render)}</div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Try an example</span>
        <div className="flex flex-wrap gap-2">
          {OPERATION_EXAMPLES[operation].map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => onExample(example)}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-left font-math text-sm text-slate-300 transition duration-200 hover:border-gold-400/40 hover:text-gold-300"
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <p className="text-xs text-slate-500">Press Enter to run</p>
        <button
          type="button"
          onClick={onRun}
          className="inline-flex items-center gap-2 rounded-xl bg-electric-500 px-5 py-2.5 text-sm font-semibold text-cosmic-950 shadow-lg shadow-electric-500/30 transition duration-200 hover:bg-electric-400 active:scale-[0.98]"
        >
          Work it out
          <Play className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
