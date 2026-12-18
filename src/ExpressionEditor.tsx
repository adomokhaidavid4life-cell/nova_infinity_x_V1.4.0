import { ArrowRight } from 'lucide-react';
import type { AlgebraOperation } from '@/algebra';
import { OPERATION_EXAMPLES, type AlgebraExample } from './algebraExamples';

const MAX_INPUT_LENGTH = 500;
const MAX_SUBSTITUTIONS_LENGTH = 200;

interface ExpressionEditorProps {
  operation: AlgebraOperation;
  input: string;
  substitutions: string;
  onInputChange: (value: string) => void;
  onSubstitutionsChange: (value: string) => void;
  onRun: () => void;
}

export function ExpressionEditor({
  operation,
  input,
  substitutions,
  onInputChange,
  onSubstitutionsChange,
  onRun,
}: ExpressionEditorProps) {
  const applyExample = (example: AlgebraExample) => {
    onInputChange(example.input);
    onSubstitutionsChange(example.substitutions ?? '');
  };

  return (
    <div className="glass flex flex-col gap-4 p-4 sm:p-6">
      <label className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Expression</span>
        <textarea
          value={input}
          maxLength={MAX_INPUT_LENGTH}
          rows={3}
          spellCheck={false}
          placeholder="Type an expression, equation or inequality"
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              onRun();
            }
          }}
          className="resize-none rounded-xl border border-white/10 bg-cosmic-900/80 px-4 py-3 font-math text-lg text-slate-50 placeholder:text-slate-500 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30"
        />
      </label>

      {operation === 'substitute' && (
        <label className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Values</span>
          <input
            value={substitutions}
            maxLength={MAX_SUBSTITUTIONS_LENGTH}
            placeholder="x = 2, y = -1"
            spellCheck={false}
            onChange={(event) => onSubstitutionsChange(event.target.value)}
            className="rounded-xl border border-white/10 bg-cosmic-900/80 px-4 py-3 font-math text-lg text-slate-50 placeholder:text-slate-500 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30"
          />
        </label>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Try an example</span>
        <div className="flex flex-wrap gap-2">
          {OPERATION_EXAMPLES[operation].map((example) => (
            <button
              key={example.input}
              type="button"
              onClick={() => applyExample(example)}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 font-math text-sm text-slate-300 transition duration-200 hover:border-gold-400/40 hover:text-gold-300"
            >
              {example.input}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <p className="text-xs text-slate-500">Press Ctrl + Enter to run</p>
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
