// Pure entitlement rules. No database, network or environment access here, so
// every rule can be unit-tested directly.

export const PRODUCT_CODES = [
  'hosted_monthly',
  'hosted_annual',
  'hosted_lifetime',
  'source_code',
  'complete_bundle',
] as const;

export type ProductCode = (typeof PRODUCT_CODES)[number];
export type EntitlementStatus = 'pending' | 'active' | 'expired' | 'revoked' | 'refunded';

export interface ProductInfo {
  name: string;
  priceUsd: number;
  /** Unlocks the hosted application. */
  grantsHosted: boolean;
  /** Includes the source-code download (delivered by Gumroad, not by this app). */
  grantsSource: boolean;
  /** Upper bound, in days, of one paid period; null for one-off purchases. */
  recurringDays: number | null;
}

export const PRODUCTS: Record<ProductCode, ProductInfo> = {
  hosted_monthly: { name: 'Hosted Monthly', priceUsd: 6.99, grantsHosted: true, grantsSource: false, recurringDays: 31 },
  hosted_annual: { name: 'Hosted Annual', priceUsd: 39.99, grantsHosted: true, grantsSource: false, recurringDays: 366 },
  hosted_lifetime: { name: 'Hosted Lifetime', priceUsd: 79, grantsHosted: true, grantsSource: false, recurringDays: null },
  source_code: { name: 'Source Code', priceUsd: 49, grantsHosted: false, grantsSource: true, recurringDays: null },
  complete_bundle: { name: 'Complete Bundle', priceUsd: 99, grantsHosted: true, grantsSource: true, recurringDays: null },
};

export function isProductCode(value: unknown): value is ProductCode {
  return typeof value === 'string' && (PRODUCT_CODES as readonly string[]).includes(value);
}

export interface EntitlementLike {
  productCode: ProductCode;
  status: EntitlementStatus;
  startsAt: string | null;
  expiresAt: string | null;
}

/** Tolerance for clock difference between the database and the function host. */
const CLOCK_SKEW_MS = 5 * 60 * 1000;

export function isEntitlementActive(entitlement: EntitlementLike, now: Date = new Date()): boolean {
  if (entitlement.status !== 'active') return false;
  if (entitlement.startsAt) {
    const start = Date.parse(entitlement.startsAt);
    if (Number.isNaN(start) || start > now.getTime() + CLOCK_SKEW_MS) return false;
  }
  if (entitlement.expiresAt) {
    const end = Date.parse(entitlement.expiresAt);
    if (Number.isNaN(end) || end <= now.getTime()) return false;
  }
  return true;
}

export interface AccessState {
  hosted: boolean;
  source: boolean;
}

export function computeAccess(entitlements: readonly EntitlementLike[], now: Date = new Date()): AccessState {
  let hosted = false;
  let source = false;
  for (const entitlement of entitlements) {
    if (!isEntitlementActive(entitlement, now)) continue;
    const info = PRODUCTS[entitlement.productCode];
    if (info.grantsHosted) hosted = true;
    if (info.grantsSource) source = true;
  }
  return { hosted, source };
}

/** The subset of Gumroad's `purchase` object that this app reads. */
export interface GumroadPurchase {
  sale_id?: string;
  product_id?: string;
  email?: string;
  refunded?: boolean;
  chargebacked?: boolean;
  disputed?: boolean;
  dispute_won?: boolean;
  subscription_id?: string | null;
  subscription_ended_at?: string | null;
  subscription_cancelled_at?: string | null;
  subscription_failed_at?: string | null;
  [key: string]: unknown;
}

export interface Assessment {
  status: EntitlementStatus;
  reason: string;
  expiresAt: string | null;
}

type ParsedDate = Date | null | 'invalid';

function parseDate(value: unknown): ParsedDate {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') return 'invalid';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'invalid' : date;
}

/**
 * Turn a Gumroad purchase into an entitlement status. Fails closed: anything
 * unparseable or ambiguous about a subscription denies access.
 */
export function assessPurchase(purchase: GumroadPurchase, code: ProductCode, now: Date = new Date()): Assessment {
  if (purchase.refunded === true) {
    return { status: 'refunded', reason: 'This purchase was refunded.', expiresAt: null };
  }
  if (purchase.chargebacked === true || (purchase.disputed === true && purchase.dispute_won !== true)) {
    return { status: 'revoked', reason: 'This purchase is disputed or was charged back.', expiresAt: null };
  }

  if (PRODUCTS[code].recurringDays === null) {
    return { status: 'active', reason: 'Verified with Gumroad.', expiresAt: null };
  }

  const failed = parseDate(purchase.subscription_failed_at);
  if (failed !== null) {
    return { status: 'expired', reason: 'The latest subscription payment failed.', expiresAt: null };
  }

  // Gumroad documents subscription_ended_at and subscription_cancelled_at as the
  // membership END date (not the moment the customer asked to cancel), and resets them
  // to null if the membership is renewed or restarted. A future end date means the
  // customer has paid through it; a past one means access is over. The earliest wins.
  const ended = parseDate(purchase.subscription_ended_at);
  const cancelled = parseDate(purchase.subscription_cancelled_at);
  if (ended === 'invalid' || cancelled === 'invalid') {
    return { status: 'expired', reason: 'The subscription status could not be read.', expiresAt: null };
  }
  const endDates = [ended, cancelled].filter((d): d is Date => d !== null);
  if (endDates.length) {
    const end = new Date(Math.min(...endDates.map(d => d.getTime())));
    if (end.getTime() <= now.getTime()) {
      return { status: 'expired', reason: 'The subscription has ended.', expiresAt: null };
    }
    return { status: 'active', reason: 'Subscription active until its end date.', expiresAt: end.toISOString() };
  }

  return { status: 'active', reason: 'Verified with Gumroad.', expiresAt: null };
}
