import { database } from './auth';
import {
  PRODUCTS, assessPurchase, computeAccess, isEntitlementActive, isProductCode,
  type AccessState, type EntitlementStatus, type ProductCode,
} from './entitlements';
import { decryptText } from './secrets';
import { verifyLicence } from './gumroad';

/** How long a successful Gumroad check is trusted before the next one. */
export const REVERIFY_AFTER_MS = 24 * 60 * 60 * 1000;
const MAX_REVERIFY_PER_REQUEST = 5;

export interface StoredEntitlement {
  id: string;
  productCode: ProductCode;
  status: EntitlementStatus;
  startsAt: string | null;
  expiresAt: string | null;
  lastVerifiedAt: string | null;
  statusReason: string | null;
  gumroadProductId: string | null;
  licenceKeyEncrypted: string | null;
}

export interface EntitlementSummary {
  id: string;
  productCode: ProductCode;
  productName: string;
  status: EntitlementStatus;
  active: boolean;
  expiresAt: string | null;
  reason: string | null;
}

export interface AccountState {
  access: AccessState;
  entitlements: EntitlementSummary[];
}

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function loadEntitlements(userId: string): Promise<StoredEntitlement[]> {
  const rows = await database()`
    SELECT id, product_code, status, starts_at, expires_at, last_verified_at, status_reason, gumroad_product_id, licence_key_encrypted
    FROM customer_entitlements WHERE user_id = ${userId} ORDER BY created_at ASC`;
  const result: StoredEntitlement[] = [];
  for (const row of rows) {
    if (!isProductCode(row.product_code)) continue;
    result.push({
      id: String(row.id),
      productCode: row.product_code,
      status: row.status as EntitlementStatus,
      startsAt: iso(row.starts_at),
      expiresAt: iso(row.expires_at),
      lastVerifiedAt: iso(row.last_verified_at),
      statusReason: (row.status_reason as string | null) ?? null,
      gumroadProductId: (row.gumroad_product_id as string | null) ?? null,
      licenceKeyEncrypted: (row.licence_key_encrypted as string | null) ?? null,
    });
  }
  return result;
}

/** Never includes the licence key, its hash or its ciphertext. */
export function buildAccountState(rows: readonly StoredEntitlement[], now: Date = new Date()): AccountState {
  return {
    access: computeAccess(rows, now),
    entitlements: rows.map(row => ({
      id: row.id,
      productCode: row.productCode,
      productName: PRODUCTS[row.productCode].name,
      status: row.status,
      active: isEntitlementActive(row, now),
      expiresAt: row.expiresAt,
      reason: row.statusReason,
    })),
  };
}

function needsReverification(row: StoredEntitlement, now: Date): boolean {
  if (!row.licenceKeyEncrypted || !row.gumroadProductId) return false;
  const recheckable = row.status === 'active' || (row.status === 'expired' && PRODUCTS[row.productCode].recurringDays !== null);
  if (!recheckable) return false;
  if (!row.lastVerifiedAt) return true;
  return now.getTime() - Date.parse(row.lastVerifiedAt) >= REVERIFY_AFTER_MS;
}

/**
 * Re-check stale licences with Gumroad (refunds, chargebacks, lapsed subscriptions).
 * When Gumroad cannot be reached the stored status is left unchanged.
 * Returns true if any row was updated.
 */
export async function refreshStaleEntitlements(rows: readonly StoredEntitlement[], now: Date = new Date()): Promise<boolean> {
  const encryptionKey = process.env.LICENCE_ENCRYPTION_KEY;
  if (!encryptionKey) return false;
  const stale = rows.filter(row => needsReverification(row, now)).slice(0, MAX_REVERIFY_PER_REQUEST);
  if (!stale.length) return false;
  const sql = database();
  let changed = false;
  await Promise.all(stale.map(async row => {
    try {
      const key = decryptText(row.licenceKeyEncrypted as string, encryptionKey);
      const result = await verifyLicence(row.gumroadProductId as string, key);
      if (result.kind === 'unavailable') return;
      if (result.kind === 'invalid') {
        await sql`UPDATE customer_entitlements SET status = 'revoked', status_reason = 'Gumroad no longer recognises this licence.', last_verified_at = NOW(), updated_at = NOW() WHERE id = ${row.id}`;
      } else {
        const assessment = assessPurchase(result.purchase, row.productCode, now);
        await sql`UPDATE customer_entitlements SET status = ${assessment.status}, status_reason = ${assessment.reason}, expires_at = ${assessment.expiresAt}, last_verified_at = NOW(), updated_at = NOW() WHERE id = ${row.id}`;
      }
      changed = true;
    } catch (error) {
      console.error('licence re-verification failed for entitlement', row.id, error);
    }
  }));
  return changed;
}
