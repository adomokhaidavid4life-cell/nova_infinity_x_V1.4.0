import type { KeyboardEvent } from 'react';

export const FIELD_CLASS =
  'rounded-xl border border-white/10 bg-cosmic-900/80 px-4 py-3 font-math text-lg text-slate-50 placeholder:text-slate-500 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30';
export const LABEL_CLASS = 'text-xs font-medium uppercase tracking-[0.2em] text-slate-400';

interface TextFieldProps {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  maxLength?: number;
  hint?: string;
}

export function TextField({ label, value, placeholder, onChange, onKeyDown, maxLength = 120, hint }: TextFieldProps) {
  return (
    <label className="flex flex-col gap-2">
      <span className={LABEL_CLASS}>{label}</span>
      <input
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        className={FIELD_CLASS}
      />
      {hint && <span className="text-xs leading-relaxed text-slate-500">{hint}</span>}
    </label>
  );
}
