import type { MatrixBlock } from '@/linear';

interface MatrixBlocksProps {
  blocks: readonly MatrixBlock[];
}

export function MatrixBlocks({ blocks }: MatrixBlocksProps) {
  if (blocks.length === 0) return null;
  return (
    <div className="glass flex flex-col gap-5 p-5 sm:p-6">
      <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-gold-300">Matrices and vectors</h2>
      <div className="flex flex-wrap gap-5">
        {blocks.map((block, index) => (
          <figure key={`${block.label}-${index}`} className="flex min-w-0 flex-col items-start gap-2">
            <figcaption className="font-math text-sm text-slate-300">{block.label}</figcaption>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-cosmic-900/60 px-4 py-3">
              <table className="border-separate border-spacing-x-4 border-spacing-y-1 font-math text-base text-slate-50">
                <tbody>
                  {block.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, c) => (
                        <td key={c} className="text-right tabular-nums">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </figure>
        ))}
      </div>
    </div>
  );
}
