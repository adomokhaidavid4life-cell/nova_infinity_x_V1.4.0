import { formatNumber, formatRational, toFraction, type AngleMode } from '@/math';
import type { CalculatorState } from './calculatorState';
import { normalizeTypedExpression } from './expressionEdit';

interface DisplayProps {
  state: CalculatorState;
  preview: number | null;
  onSetAngle: (angle: AngleMode) => void;
  onExpressionChange: (expression: string) => void;
  onEquals: () => void;
}

const ANGLE_MODES: AngleMode[] = ['deg', 'rad'];
const EXACT_DISPLAY_THRESHOLD = 1e12;

function AngleSelector({ angle, onSetAngle }: { angle: AngleMode; onSetAngle: (angle: AngleMode) => void }) {
  return (
    <div role="group" aria-label="Angle unit" className="flex rounded-full border border-white/10 bg-cosmic-900/70 p-0.5 text-xs font-semibold">
      {ANGLE_MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          aria-pressed={angle === mode}
          onClick={() => onSetAngle(mode)}
          className={`rounded-full px-3 py-1 uppercase tracking-wider transition duration-200 ${
            angle === mode ? 'bg-electric-400 text-cosmic-950' : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          {mode}
        </button>
      ))}
    </div>
  );
}

export function Display({ state, preview, onSetAngle, onExpressionChange, onEquals }: DisplayProps) {
  const { expression, angle, memory, outcome } = state;
  const result = outcome?.status === 'ok' ? outcome : null;
  const exact = result?.exact ?? null;
  const exactText =
    result && exact && (exact.denominator !== 1n || Math.abs(result.value) >= EXACT_DISPLAY_THRESHOLD)
      ? formatRational(exact)
      : null;
  const closestFraction = result && exact === null ? toFraction(result.value) : null;

  return (
    <section className="glass relative overflow-hidden p-5 sm:p-6" aria-label="Calculator display">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Scientific</span>
        <div className="flex items-center gap-2">
          {memory !== 0 && (
            <span
              className="rounded-full border border-nebula-400/40 bg-nebula-500/15 px-2.5 py-1 text-xs font-semibold text-nebula-300"
              title={`Memory holds ${formatNumber(memory)}`}
              aria-label={`Memory holds ${formatNumber(memory)}`}
            >
              M
            </span>
          )}
          <AngleSelector angle={angle} onSetAngle={onSetAngle} />
        </div>
      </div>

      <input
        type="text"
        value={expression}
        onChange={(event) => onExpressionChange(normalizeTypedExpression(event.target.value))}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onEquals();
          }
        }}
        placeholder="Type or tap keys"
        aria-label="Expression"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        className="mt-5 w-full bg-transparent text-right font-math text-2xl text-slate-100 placeholder:text-slate-600 focus:outline-none"
      />

      <div className="mt-2 flex min-h-[7rem] flex-col items-end justify-end text-right" aria-live="polite">
        {outcome?.status === 'error' && (
          <p role="alert" className="text-base leading-relaxed text-danger-400">
            {outcome.message}
          </p>
        )}
        {result && (
          <p className="max-w-full break-all font-math text-5xl leading-[1.1] text-gold-400 sm:text-6xl">
            {formatNumber(result.value)}
          </p>
        )}
        {!outcome && preview !== null && (
          <p className="font-math text-3xl text-slate-300/80">= {formatNumber(preview)}</p>
        )}
        {!outcome && preview === null && <p className="font-math text-3xl text-slate-600">0</p>}
      </div>

      {result && (exactText || closestFraction || !Number.isInteger(result.value)) && (
        <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-right text-xs text-slate-400">
          {exactText && (
            <p>
              Exact fraction <span className="font-math text-sm text-gold-300">{exactText}</span>
            </p>
          )}
          {closestFraction && (
            <p>
              Closest fraction, approximate{' '}
              <span className="font-math text-sm text-electric-300">
                {closestFraction.numerator}/{closestFraction.denominator}
              </span>
            </p>
          )}
          {!Number.isInteger(result.value) && (
            <p>
              {exact ? 'Exact result. ' : 'Decimal approximation, not exact. '}
              Decimals shown to 12 significant digits.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
