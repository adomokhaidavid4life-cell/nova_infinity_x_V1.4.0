import { Play } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import type { ComplexInputs, ComplexOperation } from '@/complex';
import { MAX_COEFFICIENT_DEGREE, OPERATION_FIELDS, TRIG_FUNCTIONS, type ComplexField } from './complexConfig';

const FIELD_CLASS =
  'rounded-xl border border-white/10 bg-cosmic-900/80 px-4 py-3 font-math text-lg text-slate-50 placeholder:text-slate-500 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30';
const LABEL_CLASS = 'text-xs font-medium uppercase tracking-[0.2em] text-slate-400';
const MAX_FIELD_LENGTH = 80;

const FIELD_LABELS: Record<Exclude<ComplexField, 'coefficients' | 'fn'>, string> = {
  z: 'z',
  w: 'w (second number)',
  n: 'n (whole number)',
  angle: 'θ in radians',
};

const FIELD_PLACEHOLDERS: Record<Exclude<ComplexField, 'coefficients' | 'fn'>, string> = {
  z: 'a + bi, such as 3 + 4i',
  w: 'a + bi, such as 1 - 2i',
  n: 'a whole number',
  angle: 'pi/3, 0.5 or 2pi',
};

function powerLabel(power: number): string {
  if (power === 0) return 'Constant';
  if (power === 1) return 'z';
  return `z^${power}`;
}

interface ComplexInputsPanelProps {
  operation: ComplexOperation;
  inputs: ComplexInputs;
  onChange: <K extends keyof ComplexInputs>(key: K, value: ComplexInputs[K]) => void;
  onDegreeChange: (degree: number) => void;
  onRun: () => void;
}

export function ComplexInputsPanel({ operation, inputs, onChange, onDegreeChange, onRun }: ComplexInputsPanelProps) {
  const fields = OPERATION_FIELDS[operation];
  const degree = inputs.coefficients.length - 1;
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onRun();
    }
  };

  return (
    <div className="glass flex flex-col gap-5 p-4 sm:p-6">
      {fields.includes('z') && (
        <TextField label={FIELD_LABELS.z} value={inputs.z} placeholder={FIELD_PLACEHOLDERS.z} onChange={(value) => onChange('z', value)} onKeyDown={handleKeyDown} />
      )}
      {fields.includes('w') && (
        <TextField
          label={operation === 'power' ? 'Exponent w' : FIELD_LABELS.w}
          value={inputs.w}
          placeholder={FIELD_PLACEHOLDERS.w}
          onChange={(value) => onChange('w', value)}
          onKeyDown={handleKeyDown}
        />
      )}
      {fields.includes('n') && (
        <TextField label={FIELD_LABELS.n} value={inputs.n} placeholder={FIELD_PLACEHOLDERS.n} onChange={(value) => onChange('n', value)} onKeyDown={handleKeyDown} />
      )}
      {fields.includes('angle') && (
        <TextField label={FIELD_LABELS.angle} value={inputs.angle} placeholder={FIELD_PLACEHOLDERS.angle} onChange={(value) => onChange('angle', value)} onKeyDown={handleKeyDown} />
      )}
      {fields.includes('fn') && (
        <label className="flex flex-col gap-2">
          <span className={LABEL_CLASS}>Function</span>
          <select
            value={inputs.fn}
            onChange={(event) => onChange('fn', event.target.value as ComplexInputs['fn'])}
            className={FIELD_CLASS}
          >
            {TRIG_FUNCTIONS.map((name) => (
              <option key={name} value={name}>
                {name}(z)
              </option>
            ))}
          </select>
        </label>
      )}
      {fields.includes('coefficients') && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className={LABEL_CLASS}>Degree</span>
            <div role="group" aria-label="Degree" className="flex gap-2">
              {Array.from({ length: MAX_COEFFICIENT_DEGREE }, (_, index) => index + 1).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={degree === option}
                  onClick={() => onDegreeChange(option)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition duration-200 ${
                    degree === option
                      ? 'border-electric-400/60 bg-electric-500/20 text-slate-50'
                      : 'border-white/10 bg-cosmic-900/60 text-slate-300 hover:border-white/20'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          {inputs.coefficients.map((value, index) => (
            <TextField
              key={index}
              label={`Coefficient of ${powerLabel(degree - index)}`}
              value={value}
              placeholder="a + bi"
              onChange={(next) =>
                onChange(
                  'coefficients',
                  inputs.coefficients.map((existing, position) => (position === index ? next : existing))
                )
              }
              onKeyDown={handleKeyDown}
            />
          ))}
        </div>
      )}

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

interface TextFieldProps {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

function TextField({ label, value, placeholder, onChange, onKeyDown }: TextFieldProps) {
  return (
    <label className="flex flex-col gap-2">
      <span className={LABEL_CLASS}>{label}</span>
      <input
        value={value}
        maxLength={MAX_FIELD_LENGTH}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        className={FIELD_CLASS}
      />
    </label>
  );
}
