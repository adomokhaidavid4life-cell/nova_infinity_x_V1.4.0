import { describe, expect, it } from 'vitest';
import { applyRangeDrafts } from './rangeDrafts';

const view = { xMin: -10, xMax: 10, yMin: -5, yMax: 5 };

describe('applyRangeDrafts', () => {
  it('returns the unchanged view when there are no drafts', () => {
    expect(applyRangeDrafts(view, {})).toEqual({ ok: true, view });
  });

  it('applies valid numeric drafts and trims whitespace', () => {
    const result = applyRangeDrafts(view, { xMin: ' -2.5 ', yMax: '8' });
    expect(result).toEqual({ ok: true, view: { xMin: -2.5, xMax: 10, yMin: -5, yMax: 8 } });
  });

  it('rejects empty or non-numeric entries', () => {
    expect(applyRangeDrafts(view, { xMin: '' })).toMatchObject({ ok: false });
    expect(applyRangeDrafts(view, { yMin: 'abc' })).toMatchObject({ ok: false });
    expect(applyRangeDrafts(view, { xMax: 'Infinity' })).toMatchObject({ ok: false });
  });

  it('rejects a range whose from value is not below its to value', () => {
    expect(applyRangeDrafts(view, { xMin: '12' })).toMatchObject({ ok: false });
    expect(applyRangeDrafts(view, { yMax: '-6' })).toMatchObject({ ok: false });
  });

  it('rejects spans below the minimum or above the maximum', () => {
    expect(applyRangeDrafts(view, { xMin: '9.9999999999', xMax: '10' })).toMatchObject({ ok: false });
    expect(applyRangeDrafts(view, { xMin: '-1e10', xMax: '1e10' })).toMatchObject({ ok: false });
  });
});
