import { useCallback, useMemo } from 'react';
import { describeValues } from '@/graphing/parameters';
import { zoomAbout } from '@/graphing/viewport';
import { AnalysisPanel } from './AnalysisPanel';
import { FunctionPanel } from './FunctionPanel';
import { GraphCanvas } from './GraphCanvas';
import { useElementWidth } from './useElementWidth';
import { useDebouncedValue } from './useDebouncedValue';
import { useGraphingWorkspace } from './useGraphingWorkspace';
import { ViewControls } from './ViewControls';

const MIN_CANVAS_HEIGHT = 340;
const MAX_CANVAS_HEIGHT = 640;
const CANVAS_ASPECT = 0.62;

export function GraphingWorkspace() {
  const graph = useGraphingWorkspace();
  const { setView } = graph;
  const { ref: canvasRef, width } = useElementWidth<HTMLDivElement>();
  const height = Math.round(Math.min(MAX_CANVAS_HEIGHT, Math.max(MIN_CANVAS_HEIGHT, width * CANVAS_ASPECT)));

  // The analysis is symbolic and can be slow, so it follows the sliders once they stop moving.
  const source = graph.selected?.compiled.source ?? null;
  const label = graph.selected
    ? `y = ${graph.selected.template}${graph.selected.parameters.length > 0 ? ` with ${describeValues(graph.selected.parameters)}` : ''}`
    : null;
  const snapshot = useMemo(() => (source === null ? null : { source, label }), [source, label]);
  const analysed = useDebouncedValue(snapshot, 300);

  const zoom = useCallback(
    (factor: number) => {
      setView((current) =>
        zoomAbout(current, factor, (current.xMin + current.xMax) / 2, (current.yMin + current.yMax) / 2),
      );
    },
    [setView],
  );

  return (
    <section className="animate-fade-up mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-6xl">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-electric-300">Workspace 04</p>
        <h1 className="mt-2 font-math text-4xl text-slate-50">Graphing</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Plot functions of x, drag to pan and scroll to zoom. Breaks in a curve mark asymptotes and undefined points, and each selected function gets its own numerical analysis.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="flex flex-col gap-6">
          <div ref={canvasRef} className="w-full min-w-0">
            {width > 0 && (
              <GraphCanvas
                functions={graph.functions}
                view={graph.view}
                onViewChange={graph.setView}
                showGrid={graph.showGrid}
                cursor={graph.cursor}
                onCursorChange={graph.setCursor}
                width={width}
                height={height}
              />
            )}
          </div>
          <ViewControls
            view={graph.view}
            onViewChange={graph.setView}
            onZoom={zoom}
            onReset={() => graph.resetView(width, height)}
            showGrid={graph.showGrid}
            onShowGridChange={graph.setShowGrid}
          />
        </div>

        <div className="flex flex-col gap-6">
          <FunctionPanel
            functions={graph.functions}
            selectedId={graph.selected?.id ?? null}
            error={graph.error}
            onAdd={graph.addFunction}
            onRemove={graph.removeFunction}
            onToggle={graph.toggleFunction}
            onSelect={graph.selectFunction}
            onClearError={graph.clearError}
            onParameterValue={graph.setParameterValue}
            onParameterRange={graph.setParameterRange}
            onToggleParameter={graph.toggleParameterPlaying}
          />
          {analysed !== snapshot && <p className="text-xs text-slate-500">The analysis updates when the sliders stop moving.</p>}
          <AnalysisPanel source={analysed?.source ?? null} label={analysed?.label ?? null} />
        </div>
      </div>
    </section>
  );
}
