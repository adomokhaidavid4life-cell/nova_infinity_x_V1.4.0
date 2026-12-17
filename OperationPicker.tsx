import { OPERATION_LABELS, type AlgebraOperation } from '@/algebra';
import { OPERATION_HINTS } from './algebraExamples';

const OPERATIONS = Object.keys(OPERATION_LABELS) as AlgebraOperation[];

interface OperationPickerProps {
  operation: AlgebraOperation;
  onChange: (operation: AlgebraOperation) => void;
}

export function OperationPicker({ operation, onChange }: OperationPickerProps) {
  return (
    <div className="glass p-4 sm:p-5">
      <div role="group" aria-label="Operation" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {OPERATIONS.map((item) => {
          const active = item === operation;
          return (
            <button
              key={item}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(item)}
              className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition duration-200 ${
                active
                  ? 'border-electric-400/60 bg-electric-500/20 text-slate-50 shadow-[0_0_24px_-8px_rgba(56,189,248,0.6)]'
                  : 'border-white/10 bg-cosmic-900/60 text-slate-300 hover:border-white/20 hover:text-slate-100'
              }`}
            >
              {OPERATION_LABELS[item]}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">{OPERATION_HINTS[operation]}</p>
    </div>
  );
}
