import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InlogEldersFout, isIngelogd, lopendeLogin, rondLoginAf, verwerkCallback } from './auth';

const opslag = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => opslag.get(k) ?? null,
  setItem: (k: string, v: string) => void opslag.set(k, v),
  removeItem: (k: string) => void opslag.delete(k),
  clear: () => opslag.clear(),
});
vi.stubGlobal('history', { replaceState: vi.fn() });
vi.stubGlobal('window', { dispatchEvent: vi.fn() });
const adres = { search: '', origin: 'https://mikedjong.github.io', pathname: '/mikester/callback/' };
vi.stubGlobal('location', adres);

const tokenVerzoeken: URLSearchParams[] = [];
vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
  tokenVerzoeken.push(new URLSearchParams(String(init.body)));
  return new Response(JSON.stringify({ access_token: 'A', refresh_token: 'R', expires_in: 3600 }), { status: 200 });
});

const PKCE = 'mikester.spotify.pkce';
const startLogin = (state = 'staat123', gestart = Date.now()) =>
  opslag.set(PKCE, JSON.stringify({ verifier: 'geheim', state, gestart }));

beforeEach(() => {
  opslag.clear();
  tokenVerzoeken.length = 0;
});

describe('terugkeer na inloggen', () => {
  it('in dezelfde app: code inwisselen met de eigen sleutel', async () => {
    startLogin();
    adres.search = '?code=CODE1&state=staat123';
    await verwerkCallback();
    expect(isIngelogd()).toBe(true);
    expect(tokenVerzoeken[0].get('code')).toBe('CODE1');
    expect(tokenVerzoeken[0].get('code_verifier')).toBe('geheim');
    expect(lopendeLogin()).toBe(false);
  });

  it('in een apart venster zonder sleutel (iPhone): inlogcode om over te zetten', async () => {
    adres.search = '?code=CODE2&state=staat123';
    const fout = await verwerkCallback().catch((e) => e);
    expect(fout).toBeInstanceOf(InlogEldersFout);
    expect((fout as InlogEldersFout).inlogcode).toBe('mikester-login:staat123:CODE2');
    expect(tokenVerzoeken).toHaveLength(0);
  });

  it('geannuleerd: duidelijke melding', async () => {
    startLogin();
    adres.search = '?error=access_denied&state=staat123';
    await expect(verwerkCallback()).rejects.toThrow('geannuleerd');
    expect(lopendeLogin()).toBe(false);
  });
});

describe('inlogcode afronden in de app', () => {
  it('juiste code: ingelogd', async () => {
    startLogin();
    expect(lopendeLogin()).toBe(true);
    await rondLoginAf('  mikester-login:staat123:CODE3\n');
    expect(isIngelogd()).toBe(true);
    expect(tokenVerzoeken[0].get('code')).toBe('CODE3');
    expect(tokenVerzoeken[0].get('code_verifier')).toBe('geheim');
  });

  it('code van een andere login wordt geweigerd', async () => {
    startLogin('staatABC');
    await expect(rondLoginAf('mikester-login:staat123:CODE3')).rejects.toThrow('andere login');
    expect(tokenVerzoeken).toHaveLength(0);
  });

  it('verlopen login of onzin wordt geweigerd', async () => {
    startLogin('staat123', Date.now() - 11 * 60_000);
    expect(lopendeLogin()).toBe(false);
    await expect(rondLoginAf('mikester-login:staat123:CODE3')).rejects.toThrow('verlopen');
    await expect(rondLoginAf('https://evil.example/?code=x')).rejects.toThrow('geen inlogcode');
    expect(tokenVerzoeken).toHaveLength(0);
  });
});
