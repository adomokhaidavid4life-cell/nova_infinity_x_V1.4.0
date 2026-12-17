import { describe, it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { decryptText, encryptText, hmacHex, normaliseLicenceKey } from './secrets';

const KEY = randomBytes(32).toString('base64');

describe('licence key normalisation', () => {
  it('accepts Gumroad-style keys and trims whitespace', () => {
    expect(normaliseLicenceKey('  A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD \n')).toBe('A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD');
  });
  it('rejects non-strings, short keys and odd characters', () => {
    expect(normaliseLicenceKey(undefined)).toBeNull();
    expect(normaliseLicenceKey(42)).toBeNull();
    expect(normaliseLicenceKey('short')).toBeNull();
    expect(normaliseLicenceKey("ABCDEFGH'; DROP TABLE x;--")).toBeNull();
    expect(normaliseLicenceKey('A'.repeat(81))).toBeNull();
  });
});

describe('encryption', () => {
  it('round-trips and uses a fresh IV each time', () => {
    const a = encryptText('A1B2C3D4-E5F60718', KEY);
    const b = encryptText('A1B2C3D4-E5F60718', KEY);
    expect(a === b).toBe(false);
    expect(decryptText(a, KEY)).toBe('A1B2C3D4-E5F60718');
  });
  it('rejects tampering and the wrong key', () => {
    const sealed = encryptText('secret-value-123', KEY);
    const parts = sealed.split('.');
    parts[3] = (parts[3][0] === 'A' ? 'B' : 'A') + parts[3].slice(1);
    expect(() => decryptText(parts.join('.'), KEY)).toThrow();
    expect(() => decryptText(sealed, randomBytes(32).toString('base64'))).toThrow();
  });
  it('rejects a malformed key', () => {
    expect(() => encryptText('x', 'dG9vc2hvcnQ=')).toThrow();
  });
});

describe('hmacHex', () => {
  const pepper = 'p'.repeat(40);
  it('is deterministic and depends on the secret', () => {
    expect(hmacHex('k', pepper)).toBe(hmacHex('k', pepper));
    expect(hmacHex('k', pepper) === hmacHex('k', 'q'.repeat(40))).toBe(false);
    expect(hmacHex('k', pepper)).toMatch(/^[0-9a-f]{64}$/);
  });
  it('refuses a weak secret', () => {
    expect(() => hmacHex('k', 'short')).toThrow();
  });
});
