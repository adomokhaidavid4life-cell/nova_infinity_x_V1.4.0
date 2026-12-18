import type { KeyboardEvent } from 'react';
import { MAX_DIMENSION, type LinearInputs, type LinearOperation } from '@/linear';
import { OPERATION_INPUTS, type InputKey } from './linearConfig';
import { clampDimension } from './useLinearWorkspace';

const FIELD_CLASS =
  'w-full min-w-0 rounded-xl border border-white/10 bg-cosmic-900/80 px-3 py-2.5 text-center font-math text-base text-slate-50 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30';
const LABEL_CLASS = 'text-xs font-medium uppercase tracking-[0.2em] text-slate-400';
const STEP_CLASS =
  'flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-cosmic-900/60 text-slate-200 transition hover:border-white/20 hover:text-slate-50 disabled:cursor-not-allowed disabled:opacity-40';

interface LinearInputsPanelProps {
  operation: LinearOperation;
  inputs: LinearInputs;
  onCell: (key: 'A' | 'B', row: number, col: number, value: string) => void;
  onEntry: (key: 'u' | 'v' | 'rhs', index: number, value: string) => void;
  onScalar: (key: 'scalar' | 'exponent', value: string) => void;
  onResizeMatrix: (key: 'A' | 'B', rows: number, cols: number) => void;
  onResizeVectors: (length: number) => void;
  onRun: () => void;
}

const MATRIX_TITLES: Record<'A' | 'B', string> = { A: 'Matrix A', B: 'Matrix B' };

export function LinearInputsPanel(props: LinearInputsPanelProps) {
  const { operation, inputs, onRun } = props;
  const needed = new Set<InputKey>(OPERATION_INPUTS[operation]);
  const handleEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') onRun();
  };

  return (
    <div className="glass flex flex-col gap-6 p-4 sm:p-5">
      {(['A', 'B'] as const).filter((key) => needed.has(key)).map((key) => {
        const rows = inputs[key].length;
        const cols = inputs[key][0]?.length ?? 1;
        return (
          <section key={key} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className={LABEL_CLASS}>{MATRIX_TITLES[key]}</span>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <Stepper label="rows" value={rows} onChange={(next) => props.onResizeMatrix(key, next, cols)} />
                <Stepper label="columns" value={cols} onChange={(next) => props.onResizeMatrix(key, rows, next)} />
              </div>
            </div>
            <div className="overflow-x-auto">
              <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(3.5rem, 1fr))` }}>
                {inputs[key].map((line, r) =>
                  line.map((cell, c) => (
                    <input
                      key={`${r}-${c}`}
                      aria-label={`${MATRIX_TITLES[key]} row ${r + 1} column ${c + 1}`}
                      value={cell}
                      inputMode="decimal"
                      spellCheck={false}
                      onChange={(event) => props.onCell(key, r, c, event.target.value)}
                      onKeyDown={handleEnter}
                      className={FIELD_CLASS}
                    />
                  ))
                )}
              </div>
            </div>
          </section>
        );
      })}

      {(needed.has('u') || needed.has('v')) && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={LABEL_CLASS}>Vectors</span>
            <Stepper label="components" value={inputs.u.length} onChange={props.onResizeVectors} />
          </div>
          {(['u', 'v'] as const).filter((key) => needed.has(key)).map((key) => (
            <div key={key} className="flex items-center gap-3">
              <span className="w-6 shrink-0 font-math text-lg text-slate-300">{key}</span>
              <div className="grid flex-1 gap-2" style={{ gridTemplateColumns: `repeat(${inputs[key].length}, minmax(0, 1fr))` }}>
                {inputs[key].map((cell, i) => (
                  <input
                    key={i}
                    aria-label={`Vector ${key} component ${i + 1}`}
                    value={cell}
                    inputMode="decimal"
                    spellCheck={false}
                    onChange={(event) => props.onEntry(key, i, event.target.value)}
                    onKeyDown={handleEnter}
                    className={FIELD_CLASS}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {needed.has('rhs') && (
        <section className="flex flex-col gap-3">
          <span className={LABEL_CLASS}>Right-hand side b</span>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${inputs.rhs.length}, minmax(0, 1fr))` }}>
            {inputs.rhs.map((cell, i) => (
              <input
                key={i}
                aria-label={`Right-hand side entry ${i + 1}`}
                value={cell}
                inputMode="decimal"
                spellCheck={false}
                onChange={(event) => props.onEntry('rhs', i, event.target.value)}
                onKeyDown={handleEnter}
                className={FIELD_CLASS}
              />
            ))}
          </div>
        </section>
      )}

      {(needed.has('scalar') || needed.has('exponent')) && (
        <section className="flex flex-col gap-3">
          <label className="flex flex-col gap-2">
            <span className={LABEL_CLASS}>{needed.has('exponent') ? 'Exponent (whole number)' : 'Scalar k'}</span>
            <input
              value={needed.has('exponent') ? inputs.exponent : inputs.scalar}
              inputMode="decimal"
              spellCheck={false}
              onChange={(event) => props.onScalar(needed.has('exponent') ? 'exponent' : 'scalar', event.target.value)}
              onKeyDown={handleEnter}
              className={`${FIELD_CLASS} max-w-[10rem]`}
            />
          </label>
        </section>
      )}

      <button
        type="button"
        onClick={onRun}
        className="rounded-xl bg-electric-500 px-5 py-3 text-sm font-semibold text-cosmic-950 shadow-[0_0_28px_-10px_rgba(56,189,248,0.9)] transition hover:bg-electric-400 active:scale-[0.99]"
      >
        Calculate
      </button>
    </div>
  );
}

interface StepperProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
}

function Stepper({ label, value, onChange }: StepperProps) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={`${label} count`}>
      <button type="button" className={STEP_CLASS} aria-label={`Remove a ${label.replace(/s$/, '')}`} disabled={value <= 1} onClick={() => onChange(clampDimension(value - 1))}>
        −
      </button>
      <span className="min-w-[4.5rem] text-center text-slate-300">
        {value} {label}
      </span>
      <button type="button" className={STEP_CLASS} aria-label={`Add a ${label.replace(/s$/, '')}`} disabled={value >= MAX_DIMENSION} onClick={() => onChange(clampDimension(value + 1))}>
        +
      </button>
    </div>
  );
}
