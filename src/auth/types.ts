import type { ProductCode } from '@/config/products';

export interface AccountUser { id: string; email: string; displayName: string | null; createdAt: string; }
export interface AuthResponse { user: AccountUser; }

export type EntitlementStatus = 'pending' | 'active' | 'expired' | 'revoked' | 'refunded';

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
  access: { hosted: boolean; source: boolean };
  entitlements: EntitlementSummary[];
}
