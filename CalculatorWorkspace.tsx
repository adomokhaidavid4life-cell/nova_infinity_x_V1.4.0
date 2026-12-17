import { Display } from './Display';
import { History } from './History';
import { Keypad } from './Keypad';
import { useCalculator } from './useCalculator';

export function CalculatorWorkspace() {
  const { state, preview, dispatch } = useCalculator();

  return (
    <section className="animate-fade-up mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-5xl">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-electric-300">Workspace 01</p>
        <h1 className="mt-2 font-math text-4xl text-slate-50">Scientific Calculator</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Type with your keyboard or tap the keys. Fractions stay exact where possible, and decimals are labelled as approximations when they are not.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6">
          <Display
            state={state}
            preview={preview}
            onSetAngle={(angle) => dispatch({ type: 'setAngle', angle })}
            onExpressionChange={(expression) => dispatch({ type: 'setExpression', expression })}
            onEquals={() => dispatch({ type: 'equals' })}
          />
          <History
            entries={state.history}
            onRecall={(expression) => dispatch({ type: 'setExpression', expression })}
            onClear={() => dispatch({ type: 'clearHistory' })}
          />
        </div>
        <Keypad onPress={dispatch} />
      </div>
    </section>
  );
}
