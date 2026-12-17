import { PRODUCT_CODES, type GumroadPurchase, type ProductCode } from './entitlements';

const VERIFY_URL = 'https://api.gumroad.com/v2/licenses/verify';

export type VerifyResult =
  | { kind: 'valid'; purchase: GumroadPurchase }
  | { kind: 'invalid' }
  | { kind: 'unavailable' };

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/**
 * Read-only licence check (increment_uses_count=false). Account binding is
 * enforced by our own database, not by Gumroad's use counter.
 *
 * 'invalid'     Gumroad answered and does not recognise the key for this product.
 * 'unavailable' Network failure, timeout, rate limit or unexpected response; the
 *               caller must not conclude anything about the licence.
 */
export async function verifyLicence(
  productId: string,
  licenceKey: string,
  fetchImpl: FetchLike = fetch,
  timeoutMs = 8000,
): Promise<VerifyResult> {
  try {
    const body = new URLSearchParams({
      product_id: productId,
      license_key: licenceKey,
      increment_uses_count: 'false',
    });
    const response = await fetchImpl(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status === 404) return { kind: 'invalid' };
    if (!response.ok) return { kind: 'unavailable' };
    const data = (await response.json()) as { success?: unknown; purchase?: unknown };
    if (data.success !== true) return { kind: 'invalid' };
    if (!data.purchase || typeof data.purchase !== 'object') return { kind: 'unavailable' };
    const purchase = data.purchase as GumroadPurchase;
    if (typeof purchase.product_id === 'string' && purchase.product_id !== productId) return { kind: 'invalid' };
    return { kind: 'valid', purchase };
  } catch {
    return { kind: 'unavailable' };
  }
}

export interface ConfiguredProduct {
  code: ProductCode;
  productId: string;
}

/** Gumroad product IDs come from GUMROAD_PRODUCT_ID_<CODE> environment variables. */
export function configuredProducts(env: Record<string, string | undefined> = process.env): ConfiguredProduct[] {
  const found: ConfiguredProduct[] = [];
  for (const code of PRODUCT_CODES) {
    const value = env[`GUMROAD_PRODUCT_ID_${code.toUpperCase()}`]?.trim();
    if (value) found.push({ code, productId: value });
  }
  return found;
}
