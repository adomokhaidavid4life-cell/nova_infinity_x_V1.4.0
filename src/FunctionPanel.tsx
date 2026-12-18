import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { GRAPH_EXAMPLES, MAX_FUNCTIONS } from './graphingConfig';
import { ParameterSliders } from './ParameterSliders';
import type { PlotFunction } from './useGraphingWorkspace';

const INPUT_CLASS =
  'min-w-0 flex-1 rounded-xl border border-white/10 bg-cosmic-900/80 px-4 py-3 font-math text-lg text-slate-50 placeholder:text-slate-500 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30';

interface FunctionPanelProps {
  functions: PlotFunction[];
  selectedId: number | null;
  error: string | null;
  onAdd: (text: string) => boolean;
  onRemove: (id: number) => void;
  onToggle: (id: number) => void;
  onSelect: (id: number) => void;
  onClearError: () => void;
  onParameterValue: (id: number, name: string, value: number) => void;
  onParameterRange: (id: number, name: string, min: number, max: number) => void;
  onToggleParameter: (id: number, name: string) => void;
}

export function FunctionPanel({
  functions,
  selectedId,
  error,
  onAdd,
  onRemove,
  onToggle,
  onSelect,
  onClearError,
  onParameterValue,
  onParameterRange,
  onToggleParameter,
}: FunctionPanelProps) {
  const [draft, setDraft] = useState('');
  const full = functions.length >= MAX_FUNCTIONS;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim()) return;
    if (onAdd(draft)) setDraft('');
  };

  return (
    <section className="glass flex flex-col gap-5 p-4 sm:p-6" aria-label="Functions">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="graph-expression" className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">
          Function of x
        </label>
        <div className="flex gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-cosmic-900/80 px-3 transition focus-within:border-electric-400/60 focus-within:ring-2 focus-within:ring-electric-500/30">
            <span className="font-math text-lg text-slate-500">y =</span>
            <input
              id="graph-expression"
              value={draft}
              maxLength={300}
              spellCheck={false}
              autoComplete="off"
              disabled={full}
              placeholder="x^2 - 2x"
              onChange={(event) => {
                setDraft(event.target.value);
                if (error) onClearError();
              }}
              className={`${INPUT_CLASS} border-0 bg-transparent px-0 py-3 ring-0 focus:ring-0`}
            />
          </div>
          <button
            type="submit"
            disabled={full || !draft.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-electric-500 px-4 py-3 text-sm font-semibold text-cosmic-950 transition duration-200 hover:bg-electric-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Plot
          </button>
        </div>
        {error && (
          <p role="alert" className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm leading-relaxed text-rose-200">
            {error}
          </p>
        )}
      </form>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Examples</span>
        <div className="flex flex-wrap gap-2">
          {GRAPH_EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              disabled={full}
              onClick={() => {
                onAdd(example.expression);
              }}
              title={example.expression}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300 transition duration-200 hover:border-white/20 hover:text-slate-50 disabled:opacity-40"
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">
          Plotted ({functions.length}/{MAX_FUNCTIONS})
        </span>
        {functions.length === 0 ? (
          <p className="text-sm leading-relaxed text-slate-400">Nothing is plotted yet. Type a function or pick an example to begin. Letters such as a, b and c become sliders.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {functions.map((item) => {
              const active = item.id === selectedId;
              return (
                <li
                  key={item.id}
                  className={`flex flex-col gap-3 rounded-xl border px-3 py-2 transition duration-200 ${
                    active ? 'border-electric-400/50 bg-electric-500/10' : 'border-white/10 bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => onSelect(item.id)}
                      aria-pressed={active}
                      className={`min-w-0 flex-1 truncate text-left font-math text-base ${
                        item.visible ? 'text-slate-50' : 'text-slate-500 line-through'
                      }`}
                      title="Show this function's analysis"
                    >
                      y = {item.template}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggle(item.id)}
                      aria-label={item.visible ? 'Hide function' : 'Show function'}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-slate-50"
                    >
                      {item.visible ? <Eye className="h-4 w-4" aria-hidden="true" /> : <EyeOff className="h-4 w-4" aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      aria-label="Remove function"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  {item.parameters.length > 0 && (
                    <ParameterSliders
                      parameters={item.parameters}
                      onValue={(name, value) => onParameterValue(item.id, name, value)}
                      onRange={(name, min, max) => onParameterRange(item.id, name, min, max)}
                      onTogglePlaying={(name) => onToggleParameter(item.id, name)}
                    />
                  )}
                  {item.problem && (
                    <p role="alert" className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
                      {item.problem} The curve shows the last values that worked.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
