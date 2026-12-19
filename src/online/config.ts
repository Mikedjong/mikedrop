// Instellingen voor "Meespelen op eigen telefoon" (Firebase Realtime Database).
// De API-sleutel van Firebase is geen geheim: hij zegt alleen welk project het is.
// De beveiliging zit in de regels van de database (database.rules.json).
//
// We gebruiken geen Firebase-bibliotheek, maar de REST-API met fetch en
// EventSource. Dat houdt de app klein en past binnen de strenge CSP.

export type FirebaseConfig = { apiKey: string; databaseUrl: string };

export function firebaseConfig(): FirebaseConfig | null {
  const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim();
  const databaseUrl = (import.meta.env.VITE_FIREBASE_DATABASE_URL ?? '').trim().replace(/\/+$/, '');
  // Alleen https; bij het ontwikkelen ook een nagebootste database op de eigen pc.
  const geldig = /^https:\/\/[a-z0-9.-]+$/i.test(databaseUrl) || (import.meta.env.DEV && /^http:\/\/127\.0\.0\.1:\d+$/.test(databaseUrl));
  if (!apiKey || !geldig) return null;
  return { apiKey, databaseUrl };
}

export const onlineBeschikbaar = () => firebaseConfig() !== null;

/** Het adres dat gasten openen (QR-code), met de spelcode achter de #, zodat hij niet naar de server gaat. */
export function meedoenLink(code: string): string {
  return `${location.origin}${import.meta.env.BASE_URL}#/mee/${code}`;
}

/** Het vaste adres voor de tv, zonder code: kort genoeg om met de afstandsbediening te typen. */
export function tvAdres(): string {
  return `${location.host}${import.meta.env.BASE_URL}tv`;
}

/** De QR-code op de tv: hiermee koppelt de host de tv aan zijn telefoon. */
export function koppelLink(tvCode: string): string {
  return `${location.origin}${import.meta.env.BASE_URL}#/koppel/${tvCode}`;
}

/** Is dit de pagina voor de tv (…/tv)? */
export function isTvPagina(): boolean {
  return location.pathname.replace(/\/$/, '').endsWith('/tv');
}

/** Het adres voor het tafelscherm (tablet, laptop of tv die alleen meekijkt). */
export function tafelLink(code: string): string {
  return `${location.origin}${import.meta.env.BASE_URL}#/tafel/${code}`;
}
