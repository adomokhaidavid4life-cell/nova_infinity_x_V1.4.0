import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';

interface ScryptParams { N: number; r: number; p: number; keylen: number }
/** Parameters for new hashes: 64 MiB per hash (128 * N * r bytes). */
const CURRENT_PARAMS: ScryptParams = { N: 65536, r: 8, p: 1, keylen: 64 };
/** Hashes written by the first account-foundation release used Node's defaults. */
const LEGACY_PARAMS: ScryptParams = { N: 16384, r: 8, p: 1, keylen: 64 };
const SCRYPT_MAXMEM = 256 * 1024 * 1024;

function derive(password: string, salt: string, params: ScryptParams): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, params.keylen, { N: params.N, r: params.r, p: params.p, maxmem: SCRYPT_MAXMEM }, (error, key) => {
      if (error) reject(error); else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const { N, r, p } = CURRENT_PARAMS;
  const derived = await derive(password, salt, CURRENT_PARAMS);
  return `scrypt$${N}$${r}$${p}$${salt}$${derived.toString('hex')}`;
}

interface ParsedHash { params: ScryptParams; salt: string; key: string; legacy: boolean }

function parseHash(stored: string): ParsedHash | null {
  const parts = stored.split('$');
  if (parts[0] !== 'scrypt') return null;
  if (parts.length === 3 && parts[1] && parts[2]) {
    return { params: LEGACY_PARAMS, salt: parts[1], key: parts[2], legacy: true };
  }
  if (parts.length === 6 && parts[4] && parts[5]) {
    const [N, r, p] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
    if (![N, r, p].every(Number.isInteger) || N < 2 ** 14 || N > 2 ** 17 || r < 1 || r > 16 || p < 1 || p > 4) return null;
    return { params: { N, r, p, keylen: parts[5].length / 2 }, salt: parts[4], key: parts[5], legacy: false };
  }
  return null;
}

export async function verifyPassword(password: string, stored: string): Promise<{ ok: boolean; needsRehash: boolean }> {
  const parsed = parseHash(stored);
  if (!parsed) return { ok: false, needsRehash: false };
  const expected = Buffer.from(parsed.key, 'hex');
  if (!Number.isInteger(parsed.params.keylen) || parsed.params.keylen < 16) return { ok: false, needsRehash: false };
  const derived = await derive(password, parsed.salt, parsed.params);
  const ok = expected.length === derived.length && timingSafeEqual(expected, derived);
  const needsRehash = ok && (parsed.legacy || parsed.params.N < CURRENT_PARAMS.N || parsed.params.r < CURRENT_PARAMS.r);
  return { ok, needsRehash };
}

let dummyHash: Promise<string> | null = null;
/** Spend the same time as a real check when the account does not exist (limits email enumeration by timing). */
export async function burnPasswordCheck(password: string) {
  dummyHash ??= hashPassword('nova-infinity-x-timing-equaliser');
  await verifyPassword(password, await dummyHash);
}

