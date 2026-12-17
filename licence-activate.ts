import {
  database, json, currentUser, rejectForeignOrigin, readJson, rateLimit, tooManyRequests,
} from './_shared/auth';
import { assessPurchase } from './_shared/entitlements';
import { configuredProducts, verifyLicence } from './_shared/gumroad';
import { encryptText, hmacHex, normaliseLicenceKey } from './_shared/secrets';
import { buildAccountState, loadEntitlements } from './_shared/entitlement-store';

export default async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  const blocked = rejectForeignOrigin(request);
  if (blocked) return blocked;
  try {
    const user = await currentUser(request);
    if (!user) return json({ error: 'Sign in to activate a licence.' }, 401);
    if (!(await rateLimit(`licence:user:${user.id}`, 10, 900))) return tooManyRequests();

    const body = await readJson(request);
    const licenceKey = normaliseLicenceKey(body?.licenceKey);
    if (!licenceKey) return json({ error: 'Enter the licence key from your Gumroad receipt.' }, 400);

    const pepper = process.env.LICENCE_KEY_PEPPER;
    const encryptionKey = process.env.LICENCE_ENCRYPTION_KEY;
    const products = configuredProducts();
    if (!pepper || !encryptionKey || !products.length) {
      console.error('licence-activate: server is missing LICENCE_KEY_PEPPER, LICENCE_ENCRYPTION_KEY or GUMROAD_PRODUCT_ID_* variables');
      return json({ error: 'Licence activation is not configured on this server yet.' }, 503);
    }

    // A Gumroad licence key belongs to one product; ask each configured product.
    const checks = await Promise.all(products.map(async product => ({ product, result: await verifyLicence(product.productId, licenceKey) })));
    const match = checks.find(check => check.result.kind === 'valid');
    if (!match || match.result.kind !== 'valid') {
      if (checks.some(check => check.result.kind === 'unavailable')) {
        return json({ error: 'Gumroad could not be reached to check this key. Please try again in a moment.' }, 503);
      }
      return json({ error: 'That licence key was not recognised. Check it and try again.' }, 404);
    }

    const { product, result } = match;
    const assessment = assessPurchase(result.purchase, product.code);
    if (assessment.status !== 'active') return json({ error: assessment.reason }, 422);

    const sql = database();
    // Hash the upper-cased key so re-typing the same key in another letter case cannot create a second binding.
    const keyHash = hmacHex(licenceKey.toUpperCase(), pepper);
    const encrypted = encryptText(licenceKey, encryptionKey);
    // sale_id is documented by Gumroad; fall back to the purchase id so the one-account-per-sale rule never silently degrades.
    const purchase = result.purchase;
    const saleId = typeof purchase.sale_id === 'string' && purchase.sale_id
      ? purchase.sale_id
      : (typeof purchase.id === 'string' && purchase.id ? purchase.id : null);

    // One statement: create the entitlement and its activation record together.
    const created = await sql`
      WITH inserted AS (
        INSERT INTO customer_entitlements
          (user_id, product_code, status, source, gumroad_sale_id, licence_key_hash, licence_key_encrypted, gumroad_product_id, starts_at, expires_at, last_verified_at, status_reason)
        VALUES
          (${user.id}, ${product.code}, 'active', 'gumroad', ${saleId}, ${keyHash}, ${encrypted}, ${product.productId}, NOW(), ${assessment.expiresAt}, NOW(), ${assessment.reason})
        ON CONFLICT DO NOTHING
        RETURNING id, user_id
      )
      INSERT INTO licence_activations (entitlement_id, user_id) SELECT id, user_id FROM inserted RETURNING entitlement_id`;

    if (!created.length) {
      const existing = await sql`SELECT id, user_id FROM customer_entitlements WHERE licence_key_hash = ${keyHash} OR (${saleId}::text IS NOT NULL AND gumroad_sale_id = ${saleId})`;
      if (existing.some(row => row.user_id !== user.id)) {
        return json({ error: 'This licence key is already linked to another account.' }, 409);
      }
      // Same account re-entering its own key. Gumroad has just confirmed it is currently valid, so bring the
      // stored row up to date (for example a lapsed membership that was renewed) instead of leaving it stale.
      for (const row of existing) {
        await sql`UPDATE customer_entitlements SET status = 'active', status_reason = ${assessment.reason}, expires_at = ${assessment.expiresAt}, gumroad_product_id = ${product.productId}, last_verified_at = NOW(), updated_at = NOW() WHERE id = ${row.id} AND user_id = ${user.id}`;
      }
    }

    return json(buildAccountState(await loadEntitlements(user.id)), created.length ? 201 : 200);
  } catch (error) {
    console.error('licence-activate failed', error);
    return json({ error: 'Licence activation is temporarily unavailable. Please try again.' }, 500);
  }
};
