import type { ResultTable } from '@/plot/types';

interface DataTableProps {
  table: ResultTable;
}

/** A scrollable table with a sticky header, used for iteration logs and partial sums. */
export function DataTable({ table }: DataTableProps) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-medium text-slate-100">{table.caption}</h3>
      <div className="max-h-96 overflow-auto rounded-xl border border-white/10">
        <table className="w-full border-collapse text-left font-math text-sm">
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th key={column} scope="col" className="sticky top-0 whitespace-nowrap border-b border-white/10 bg-cosmic-900 px-3 py-2 text-xs font-medium text-slate-400">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b border-white/5 last:border-0 odd:bg-white/[0.02]">
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="whitespace-nowrap px-3 py-1.5 text-slate-200">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.footnote && <p className="text-xs text-slate-500">{table.footnote}</p>}
    </section>
  );
}
