import { describe, it, expect } from 'vitest';
import { clientIp, hasControlChars, validEmail } from './auth';

const req = (headers: Record<string, string>) => new Request('https://nova.test/x', { headers });

describe('clientIp', () => {
  it('uses only the Netlify-provided header', () => {
    expect(clientIp(req({ 'x-nf-client-connection-ip': '203.0.113.9' }))).toBe('203.0.113.9');
  });
  it('ignores client-controlled X-Forwarded-For (regression: it let callers dodge per-IP rate limits)', () => {
    expect(clientIp(req({ 'x-forwarded-for': '198.51.100.7' }))).toBe('unknown');
    expect(clientIp(req({ 'x-nf-client-connection-ip': '203.0.113.9', 'x-forwarded-for': '198.51.100.7' }))).toBe('203.0.113.9');
  });
  it('treats an absurdly long header as unknown', () => {
    expect(clientIp(req({ 'x-nf-client-connection-ip': 'x'.repeat(65) }))).toBe('unknown');
  });
});

describe('control characters', () => {
  it('detects NUL, C0, DEL, C1 and Unicode line separators', () => {
    for (const bad of ['a\u0000b', 'a\u0001b', 'a\nb', 'a\tb', 'a\u007fb', 'a\u0085b', 'a\u2028b', 'a\u2029b']) expect(hasControlChars(bad)).toBe(true);
  });
  it('allows ordinary text including accents, CJK and emoji', () => {
    for (const ok of ['Ada Lovelace', 'José Núñez', '李雷', 'Zoë 🚀', "O'Brien-Smith"]) expect(hasControlChars(ok)).toBe(false);
  });
  it('validEmail rejects control characters (regression: NUL reached Postgres and caused a 500)', () => {
    expect(validEmail('nul\u0000@x.com')).toBe(false);
    expect(validEmail('a@x.com')).toBe(true);
    expect(validEmail('a b@x.com')).toBe(false);
    expect(validEmail('a'.repeat(250) + '@x.com')).toBe(false);
  });
});
