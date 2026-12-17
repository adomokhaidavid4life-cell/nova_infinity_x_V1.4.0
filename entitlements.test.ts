import { describe, it, expect } from 'vitest';
import { PRODUCTS, assessPurchase, computeAccess, isEntitlementActive, type EntitlementLike } from './entitlements';

const NOW = new Date('2026-11-21T12:00:00Z');
const ent = (over: Partial<EntitlementLike> = {}): EntitlementLike => ({
  productCode: 'hosted_lifetime', status: 'active', startsAt: '2026-11-01T00:00:00Z', expiresAt: null, ...over,
});

describe('catalogue', () => {
  it('has the agreed prices', () => {
    expect(PRODUCTS.hosted_monthly.priceUsd).toBe(6.99);
    expect(PRODUCTS.hosted_annual.priceUsd).toBe(39.99);
    expect(PRODUCTS.hosted_lifetime.priceUsd).toBe(79);
    expect(PRODUCTS.source_code.priceUsd).toBe(49);
    expect(PRODUCTS.complete_bundle.priceUsd).toBe(99);
  });
});

describe('computeAccess', () => {
  it('denies everything with no entitlements', () => {
    expect(computeAccess([], NOW)).toEqual({ hosted: false, source: false });
  });
  it('hosted plans unlock hosted only', () => {
    for (const code of ['hosted_monthly', 'hosted_annual', 'hosted_lifetime'] as const) {
      expect(computeAccess([ent({ productCode: code })], NOW)).toEqual({ hosted: true, source: false });
    }
  });
  it('source code alone does not unlock the hosted app', () => {
    expect(computeAccess([ent({ productCode: 'source_code' })], NOW)).toEqual({ hosted: false, source: true });
  });
  it('the bundle unlocks hosted and source', () => {
    expect(computeAccess([ent({ productCode: 'complete_bundle' })], NOW)).toEqual({ hosted: true, source: true });
  });
  it('ignores non-active statuses', () => {
    for (const status of ['pending', 'expired', 'revoked', 'refunded'] as const) {
      expect(computeAccess([ent({ status })], NOW).hosted).toBe(false);
    }
  });
  it('ignores entitlements past expires_at, honours future ones', () => {
    expect(isEntitlementActive(ent({ expiresAt: '2026-11-21T11:59:59Z' }), NOW)).toBe(false);
    expect(isEntitlementActive(ent({ expiresAt: '2026-11-21T12:00:00Z' }), NOW)).toBe(false);
    expect(isEntitlementActive(ent({ expiresAt: '2026-12-01T00:00:00Z' }), NOW)).toBe(true);
  });
  it('fails closed on unparseable dates', () => {
    expect(isEntitlementActive(ent({ expiresAt: 'garbage' }), NOW)).toBe(false);
    expect(isEntitlementActive(ent({ startsAt: 'garbage' }), NOW)).toBe(false);
  });
  it('tolerates small clock skew on starts_at but not large', () => {
    expect(isEntitlementActive(ent({ startsAt: '2026-11-21T12:02:00Z' }), NOW)).toBe(true);
    expect(isEntitlementActive(ent({ startsAt: '2026-11-21T13:00:00Z' }), NOW)).toBe(false);
  });
  it('any one active entitlement is enough', () => {
    const list = [ent({ status: 'refunded' }), ent({ productCode: 'hosted_monthly', expiresAt: '2026-12-01T00:00:00Z' })];
    expect(computeAccess(list, NOW).hosted).toBe(true);
  });
});

describe('assessPurchase', () => {
  it('lifetime purchase is active with no expiry', () => {
    expect(assessPurchase({}, 'hosted_lifetime', NOW)).toEqual({ status: 'active', reason: 'Verified with Gumroad.', expiresAt: null });
  });
  it('refund beats everything', () => {
    expect(assessPurchase({ refunded: true }, 'hosted_lifetime', NOW).status).toBe('refunded');
    expect(assessPurchase({ refunded: true }, 'hosted_monthly', NOW).status).toBe('refunded');
  });
  it('chargeback or unresolved dispute revokes; a won dispute does not', () => {
    expect(assessPurchase({ chargebacked: true }, 'source_code', NOW).status).toBe('revoked');
    expect(assessPurchase({ disputed: true }, 'source_code', NOW).status).toBe('revoked');
    expect(assessPurchase({ disputed: true, dispute_won: false }, 'source_code', NOW).status).toBe('revoked');
    expect(assessPurchase({ disputed: true, dispute_won: true }, 'source_code', NOW).status).toBe('active');
  });
  it('a healthy subscription is active', () => {
    expect(assessPurchase({ subscription_id: 'x' }, 'hosted_monthly', NOW).status).toBe('active');
  });
  it('failed subscription payment expires access', () => {
    expect(assessPurchase({ subscription_failed_at: '2026-11-10T00:00:00Z' }, 'hosted_monthly', NOW).status).toBe('expired');
  });
  it('ended subscription: past end expires, future end keeps access until then', () => {
    expect(assessPurchase({ subscription_ended_at: '2026-11-01T00:00:00Z' }, 'hosted_annual', NOW).status).toBe('expired');
    const future = assessPurchase({ subscription_ended_at: '2026-12-01T00:00:00Z' }, 'hosted_annual', NOW);
    expect(future.status).toBe('active');
    expect(future.expiresAt).toBe('2026-12-01T00:00:00.000Z');
  });
  it('cancelled subscription: Gumroad reports the membership END date, so access stops exactly then', () => {
    // Regression: the end date used to be mistaken for the cancellation moment and a whole
    // extra period (31 / 366 days) was added, so annual members kept access for ~a year after it ended.
    const paidThrough = assessPurchase({ subscription_cancelled_at: '2026-12-05T00:00:00Z' }, 'hosted_monthly', NOW);
    expect(paidThrough.status).toBe('active');
    expect(paidThrough.expiresAt).toBe('2026-12-05T00:00:00.000Z');
    expect(assessPurchase({ subscription_cancelled_at: '2026-11-10T00:00:00Z' }, 'hosted_monthly', NOW).status).toBe('expired');
    expect(assessPurchase({ subscription_cancelled_at: '2026-09-01T00:00:00Z' }, 'hosted_monthly', NOW).status).toBe('expired');
    expect(assessPurchase({ subscription_cancelled_at: '2026-09-01T00:00:00Z' }, 'hosted_annual', NOW).status).toBe('expired');
    expect(assessPurchase({ subscription_cancelled_at: '2026-11-21T12:00:00Z' }, 'hosted_annual', NOW).status).toBe('expired');
  });
  it('when both end timestamps are present the earlier one wins', () => {
    const r = assessPurchase({ subscription_ended_at: '2027-01-01T00:00:00Z', subscription_cancelled_at: '2026-12-05T00:00:00Z' }, 'hosted_annual', NOW);
    expect(r.status).toBe('active');
    expect(r.expiresAt).toBe('2026-12-05T00:00:00.000Z');
    expect(assessPurchase({ subscription_ended_at: '2027-01-01T00:00:00Z', subscription_cancelled_at: '2026-11-01T00:00:00Z' }, 'hosted_annual', NOW).status).toBe('expired');
  });
  it('a renewed membership (end fields reset to null) is active again', () => {
    expect(assessPurchase({ subscription_ended_at: null, subscription_cancelled_at: null, subscription_failed_at: null }, 'hosted_monthly', NOW).status).toBe('active');
  });
  it('fails closed on unreadable subscription dates', () => {
    expect(assessPurchase({ subscription_ended_at: 'nope' }, 'hosted_monthly', NOW).status).toBe('expired');
    expect(assessPurchase({ subscription_cancelled_at: 'nope' }, 'hosted_monthly', NOW).status).toBe('expired');
    expect(assessPurchase({ subscription_ended_at: '2027-01-01T00:00:00Z', subscription_cancelled_at: 'nope' }, 'hosted_annual', NOW).status).toBe('expired');
    expect(assessPurchase({ subscription_cancelled_at: 12345 as unknown as string }, 'hosted_monthly', NOW).status).toBe('expired');
  });
  it('subscription fields never affect one-off products', () => {
    expect(assessPurchase({ subscription_ended_at: '2020-01-01T00:00:00Z' }, 'hosted_lifetime', NOW).status).toBe('active');
  });
});
