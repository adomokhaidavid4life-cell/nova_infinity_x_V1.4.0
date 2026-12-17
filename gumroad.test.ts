import { describe, it, expect } from 'vitest';
import { configuredProducts, verifyLicence } from './gumroad';

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('verifyLicence', () => {
  it('sends a read-only form POST with product_id and licence key', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const result = await verifyLicence('PID', 'KEY-12345678', async (url, init) => {
      seen = { url, init };
      return reply(200, { success: true, uses: 1, purchase: { product_id: 'PID', sale_id: 'S1' } });
    });
    expect(result.kind).toBe('valid');
    expect(seen?.url).toBe('https://api.gumroad.com/v2/licenses/verify');
    expect(seen?.init.method).toBe('POST');
    const params = new URLSearchParams(String(seen?.init.body));
    expect(params.get('product_id')).toBe('PID');
    expect(params.get('license_key')).toBe('KEY-12345678');
    expect(params.get('increment_uses_count')).toBe('false');
  });
  it('treats 404 and success:false as invalid', async () => {
    expect((await verifyLicence('P', 'KEY-12345678', async () => reply(404, { success: false }))).kind).toBe('invalid');
    expect((await verifyLicence('P', 'KEY-12345678', async () => reply(200, { success: false }))).kind).toBe('invalid');
  });
  it('treats a purchase for a different product as invalid', async () => {
    const r = await verifyLicence('P', 'KEY-12345678', async () => reply(200, { success: true, purchase: { product_id: 'OTHER' } }));
    expect(r.kind).toBe('invalid');
  });
  it('treats server errors, network errors and garbage as unavailable, never invalid', async () => {
    expect((await verifyLicence('P', 'KEY-12345678', async () => reply(500, {}))).kind).toBe('unavailable');
    expect((await verifyLicence('P', 'KEY-12345678', async () => reply(429, {}))).kind).toBe('unavailable');
    expect((await verifyLicence('P', 'KEY-12345678', async () => { throw new Error('offline'); })).kind).toBe('unavailable');
    expect((await verifyLicence('P', 'KEY-12345678', async () => new Response('<html>', { status: 200 }))).kind).toBe('unavailable');
    expect((await verifyLicence('P', 'KEY-12345678', async () => reply(200, { success: true }))).kind).toBe('unavailable');
  });
});

describe('configuredProducts', () => {
  it('reads GUMROAD_PRODUCT_ID_<CODE> and skips unset or blank ones', () => {
    const list = configuredProducts({
      GUMROAD_PRODUCT_ID_HOSTED_MONTHLY: ' abc== ',
      GUMROAD_PRODUCT_ID_COMPLETE_BUNDLE: 'def',
      GUMROAD_PRODUCT_ID_SOURCE_CODE: '   ',
    });
    expect(list).toEqual([
      { code: 'hosted_monthly', productId: 'abc==' },
      { code: 'complete_bundle', productId: 'def' },
    ]);
  });
});
