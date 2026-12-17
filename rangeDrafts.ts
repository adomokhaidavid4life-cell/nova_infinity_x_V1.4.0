import { isValidRange, type Viewport } from '@/graphing/viewport';

export type RangeKey = 'xMin' | 'xMax' | 'yMin' | 'yMax';
export type RangeDrafts = Partial<Record<RangeKey, string>>;

export type RangeResult = { ok: true; view: Viewport } | { ok: false; error: string };

const NUMBER_ERROR = 'Enter plain numbers for every range, such as -10 or 2.5.';
const ORDER_ERROR = 'Each "from" value must be smaller than its "to" value.';

export function applyRangeDrafts(view: Viewport, drafts: RangeDrafts): RangeResult {
  const next = { ...view };
  for (const key of Object.keys(drafts) as RangeKey[]) {
    const text = drafts[key];
    if (text === undefined) continue;
    const trimmed = text.trim();
    const parsed = Number(trimmed);
    if (trimmed === '' || !Number.isFinite(parsed)) return { ok: false, error: NUMBER_ERROR };
    next[key] = parsed;
  }
  if (!isValidRange(next.xMin, next.xMax) || !isValidRange(next.yMin, next.yMax)) {
    return { ok: false, error: ORDER_ERROR };
  }
  return { ok: true, view: next };
}
