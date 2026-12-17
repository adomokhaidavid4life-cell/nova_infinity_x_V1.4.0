import { ArrowRight } from 'lucide-react';
import { FIELD_LABELS, getTab, type CalculusExample, type CalculusValues, type FieldId, type TabId } from './calculusConfig';

const MAX_FIELD_LENGTH = 500;
const INPUT_CLASS =
  'rounded-xl border border-white/10 bg-cosmic-900/80 px-4 py-3 font-math text-lg text-slate-50 placeholder:text-slate-500 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30';

interface CalculusInputsProps {
  tab: TabId;
  operation: string;
  values: CalculusValues;
  onOperationChange: (operation: string) => void;
  onValueChange: (field: FieldId, text: string) => void;
  onExample: (example: CalculusExample) => void;
  onRun: () => void;
}

export function CalculusInputs({
  tab,
  operation,
  values,
  onOperationChange,
  onValueChange,
  onExample,
  onRun,
}: CalculusInputsProps) {
  const config = getTab(tab);
  const fields = config.fieldsFor(operation);

  return (
    <div className="glass flex flex-col gap-5 p-4 sm:p-6">
      <p className="text-sm leading-relaxed text-slate-400">{config.hint}</p>

      {config.operations.length > 0 && (
        <div role="radiogroup" aria-label="Operation" className="flex flex-wrap gap-2">
          {config.operations.map((item) => {
            const active = item.id === operation;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onOperationChange(item.id)}
                className={`rounded-lg border px-3 py-2 text-sm transition duration-200 ${
                  active
                    ? 'border-electric-400/60 bg-electric-500/15 text-electric-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {fields.map((field) => (
        <label key={field} className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">{FIELD_LABELS[field].label}</span>
          <input
            value={values[field]}
            maxLength={MAX_FIELD_LENGTH}
            spellCheck={false}
            placeholder={FIELD_LABELS[field].placeholder}
            onChange={(event) => onValueChange(field, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onRun();
            }}
            className={INPUT_CLASS}
          />
        </label>
      ))}

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Worked examples</span>
        <div className="flex flex-wrap gap-2">
          {config.examples.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => onExample(example)}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm text-slate-300 transition duration-200 hover:border-gold-400/40 hover:text-gold-300"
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
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
