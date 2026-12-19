import type { PlotSpec, ResultTable } from '@/plot/types';
import { DataTable } from './DataTable';
import { PlotSvg } from './PlotSvg';

interface ResultVisualsProps {
  plots: readonly PlotSpec[];
  table: ResultTable | null;
}

/** Plots and the data table that accompany a result. Renders nothing when there is neither. */
export function ResultVisuals({ plots, table }: ResultVisualsProps) {
  if (plots.length === 0 && table === null) return null;
  return (
    <div className="glass animate-fade-up flex flex-col gap-6 p-5 sm:p-6">
      {plots.map((plot) => (
        <PlotSvg key={plot.title} spec={plot} />
      ))}
      {table && <DataTable table={table} />}
    </div>
  );
}
