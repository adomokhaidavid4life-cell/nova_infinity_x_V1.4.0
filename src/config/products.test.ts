import { describe, it, expect } from 'vitest';
import { PLANS } from './products';
import { PRODUCTS, PRODUCT_CODES } from '../../netlify/functions/_shared/entitlements';

describe('plans stay in sync with the server catalogue', () => {
  it('lists exactly the five server products, in the same order', () => {
    expect(PLANS.map(plan => plan.code)).toEqual([...PRODUCT_CODES]);
  });
  it('uses the same names and prices as the server', () => {
    for (const plan of PLANS) {
      expect(plan.name).toBe(PRODUCTS[plan.code].name);
      expect(plan.priceUsd).toBe(PRODUCTS[plan.code].priceUsd);
    }
  });
});
