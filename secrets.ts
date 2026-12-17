import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

/** Licence keys are bearer secrets: keep them as typed (trimmed) and reject odd input. */
export function normaliseLicenceKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const key = value.trim();
  return /^[A-Za-z0-9-]{8,80}$/.test(key) ? key : null;
}

/** Keyed hash used to detect the same key being linked twice. Not reversible. */
export function hmacHex(value: string, secret: string): string {
  if (secret.length < 32) throw new Error('LICENCE_KEY_PEPPER must be at least 32 characters.');
  return createHmac('sha256', secret).update(value).digest('hex');
}

function keyFrom(base64Key: string): Buffer {
  const key = Buffer.from(base64Key, 'base64');
  if (key.length !== 32) throw new Error('LICENCE_ENCRYPTION_KEY must be 32 random bytes, base64 encoded.');
  return key;
}

/** AES-256-GCM. Output: v1.<iv>.<tag>.<ciphertext>, each base64url. */
export function encryptText(plain: string, base64Key: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(base64Key), iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64url'), tag.toString('base64url'), body.toString('base64url')].join('.');
}

export function decryptText(payload: string, base64Key: string): string {
  const [version, iv, tag, body] = payload.split('.');
  if (version !== 'v1' || !iv || !tag || !body) throw new Error('Unsupported ciphertext format.');
  const decipher = createDecipheriv('aes-256-gcm', keyFrom(base64Key), Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8');
}
