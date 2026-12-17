import { describe, it, expect } from 'vitest';
import { scryptSync } from 'node:crypto';
import { hashPassword, verifyPassword } from './passwords';

describe('password hashing', () => {
  it('hashes with current parameters and verifies', async () => {
    const stored = await hashPassword('correct horse battery');
    expect(stored.startsWith('scrypt$65536$8$1$')).toBe(true);
    expect(await verifyPassword('correct horse battery', stored)).toEqual({ ok: true, needsRehash: false });
    expect((await verifyPassword('wrong password!!', stored)).ok).toBe(false);
  });
  it('salts every hash', async () => {
    expect((await hashPassword('same-password-1')) === (await hashPassword('same-password-1'))).toBe(false);
  });
  it('still verifies hashes from the first account-foundation release and flags them for upgrade', async () => {
    const salt = 'a1b2c3d4e5f60718a1b2c3d4e5f60718';
    const legacy = `scrypt$${salt}$${scryptSync('legacy-password-1', salt, 64).toString('hex')}`;
    expect(await verifyPassword('legacy-password-1', legacy)).toEqual({ ok: true, needsRehash: true });
    expect((await verifyPassword('not-the-password', legacy)).ok).toBe(false);
  });
  it('rejects malformed or foreign hashes without throwing', async () => {
    for (const bad of ['', 'plain', 'bcrypt$x$y', 'scrypt$only', 'scrypt$1$2$3$salt$ab', 'scrypt$65536$8$1$salt$']) {
      expect((await verifyPassword('whatever-1234', bad)).ok).toBe(false);
    }
  });
});
