// Hulpfuncties voor de PKCE-login (zonder client secret).

// 64 tekens, zodat elke willekeurige byte (0–255) eerlijk op een teken valt.
const TEKENS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function willekeurigeTekst(lengte = 64): string {
  const bytes = crypto.getRandomValues(new Uint8Array(lengte));
  return Array.from(bytes, (b) => TEKENS[b % TEKENS.length]).join('');
}

export function base64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binair = '';
  for (const b of bytes) binair += String.fromCharCode(b);
  return btoa(binair).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function codeChallenge(verifier: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(hash);
}
