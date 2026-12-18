interface OperationGroup<T extends string> {
  readonly label: string;
  readonly operations: readonly T[];
}

interface OperationGroupsProps<T extends string> {
  groups: readonly OperationGroup<T>[];
  labels: Readonly<Record<T, string>>;
  hints: Readonly<Record<T, string>>;
  operation: T;
  onChange: (operation: T) => void;
}

/** The grouped operation buttons and the one-line hint shown at the top of a workspace. */
export function OperationGroups<T extends string>({ groups, labels, hints, operation, onChange }: OperationGroupsProps<T>) {
  return (
    <div className="glass flex flex-col gap-4 p-4 sm:p-5">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">{group.label}</span>
          <div role="group" aria-label={group.label} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {group.operations.map((item) => {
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
                  {labels[item]}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="border-t border-white/10 pt-4 text-sm leading-relaxed text-slate-400">{hints[operation]}</p>
    </div>
  );
}
