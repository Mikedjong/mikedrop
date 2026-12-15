import { describe, expect, it } from 'vitest';
import { codeChallenge, willekeurigeTekst } from './pkce';

describe('PKCE', () => {
  it('maakt de juiste code challenge (voorbeeld uit RFC 7636)', async () => {
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    expect(await codeChallenge(verifier)).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('maakt willekeurige tekst met alleen toegestane tekens', () => {
    const a = willekeurigeTekst(64);
    const b = willekeurigeTekst(64);
    expect(a).toHaveLength(64);
    expect(a).toMatch(/^[A-Za-z0-9\-_]+$/);
    expect(a).not.toBe(b);
  });
});
