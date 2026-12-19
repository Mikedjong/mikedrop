// Test de beveiligingsregels (database.rules.json) tegen de echte Firebase-database.
// Gebruik: npm run test:regels   (leest VITE_FIREBASE_API_KEY en VITE_FIREBASE_DATABASE_URL uit .env)
//
// Het script maakt drie anonieme testgebruikers en één testspel aan, probeert
// toegestane en verboden dingen, en ruimt het testspel daarna op.
// De anonieme testgebruikers blijven in Firebase staan (Authentication → Gebruikers);
// die kun je daar verwijderen als je wilt.
import { readFileSync } from 'node:fs';

function leesEnv() {
  const env = { ...process.env };
  try {
    for (const regel of readFileSync('.env', 'utf8').split(/\r?\n/)) {
      const m = regel.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m && !env[m[1]]) env[m[1]] = m[2];
    }
  } catch {
    // geen .env
  }
  return env;
}

const env = leesEnv();
const API_KEY = env.VITE_FIREBASE_API_KEY;
const DB = (env.VITE_FIREBASE_DATABASE_URL ?? '').replace(/\/+$/, '');
if (!API_KEY || !DB) {
  console.error('Zet VITE_FIREBASE_API_KEY en VITE_FIREBASE_DATABASE_URL in .env.');
  process.exit(1);
}

const SV = { '.sv': 'timestamp' };
const ALFABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = Array.from({ length: 12 }, () => ALFABET[Math.floor(Math.random() * 31)]).join('');

async function gebruiker() {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(`Anoniem inloggen mislukt: ${d.error?.message}`);
  return { uid: d.localId, token: d.idToken };
}

async function doe(wie, methode, pad, waarde) {
  const auth = wie ? `?auth=${encodeURIComponent(wie.token)}` : '';
  const r = await fetch(`${DB}/${pad}.json${auth}`, {
    method: methode,
    headers: waarde === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: waarde === undefined ? undefined : JSON.stringify(waarde),
  });
  return r.ok;
}

let fouten = 0;
async function verwacht(beschrijving, mag, actie) {
  const ok = await actie();
  const goed = ok === mag;
  if (!goed) fouten++;
  console.log(`${goed ? '✓' : '✗'} ${mag ? 'mag' : 'mag niet'}: ${beschrijving}${goed ? '' : `  (was ${ok ? 'toegestaan' : 'geweigerd'})`}`);
}

const host = await gebruiker();
const gast = await gebruiker();
const vreemde = await gebruiker();
const spel = `spellen/${code}`;

console.log(`Testspel ${code}\n`);
await verwacht('spel aanmaken met een ongeldige code', false, () =>
  doe(host, 'PUT', 'spellen/kort', { host: host.uid, aangemaakt: SV, staat: { schema: 1 } }),
);
await verwacht('spel aanmaken voor iemand anders', false, () =>
  doe(vreemde, 'PUT', spel, { host: host.uid, aangemaakt: SV }),
);
await verwacht('spel aanmaken met een eigen tijd', false, () =>
  doe(host, 'PUT', spel, { host: host.uid, aangemaakt: 1, staat: { schema: 1 } }),
);
await verwacht('host maakt het spel aan', true, () =>
  doe(host, 'PUT', spel, { host: host.uid, aangemaakt: SV, staat: { schema: 1, beurt: 0 } }),
);
await verwacht('een ander maakt hetzelfde spel opnieuw aan', false, () =>
  doe(vreemde, 'PUT', spel, { host: vreemde.uid, aangemaakt: SV }),
);
await verwacht('zonder login lezen', false, () => doe(null, 'GET', spel));
await verwacht('de lijst met alle spellen lezen', false, () => doe(gast, 'GET', 'spellen'));
await verwacht('gast met de code leest het spel', true, () => doe(gast, 'GET', spel));
await verwacht('gast wijzigt de spelstand', false, () => doe(gast, 'PATCH', `${spel}/staat`, { beurt: 5 }));
await verwacht('gast maakt zich host', false, () => doe(gast, 'PUT', `${spel}/host`, gast.uid));
await verwacht('gast schrijft iets onbekends in het spel', false, () => doe(gast, 'PUT', `${spel}/extra`, 'x'));
await verwacht('gast meldt zich aan', true, () => doe(gast, 'PUT', `${spel}/gasten/${gast.uid}`, { naam: 'Anna', sinds: SV }));
await verwacht('gast meldt zich aan met een te lange naam', false, () =>
  doe(gast, 'PUT', `${spel}/gasten/${gast.uid}`, { naam: 'x'.repeat(31), sinds: SV }),
);
await verwacht('gast schrijft een extra veld', false, () =>
  doe(gast, 'PUT', `${spel}/gasten/${gast.uid}`, { naam: 'Anna', sinds: SV, admin: true }),
);
await verwacht('gast schrijft namens een ander', false, () =>
  doe(gast, 'PUT', `${spel}/gasten/${vreemde.uid}`, { naam: 'Nep', sinds: SV }),
);
await verwacht('gast drukt op de buzzer', true, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v1', soort: 'buzz', beurt: 0, tijd: SV }),
);
await verwacht('gast drukt met een eigen tijd (voordringen)', false, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v2', soort: 'buzz', beurt: 0, tijd: 1 }),
);
await verwacht('gast stuurt een onbekend verzoek', false, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v3', soort: 'winnen', beurt: 0, tijd: SV }),
);
await verwacht('gast typt een antwoord bij de buzzer', true, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v7', soort: 'buzz', beurt: 0, artiest: 'Queen', titel: 'Bohemian Rhapsody', tijd: SV }),
);
await verwacht('gast typt een te lang antwoord', false, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v8', soort: 'buzz', beurt: 0, artiest: 'x'.repeat(101), titel: 'y', tijd: SV }),
);
await verwacht('gast legt zijn kaart (plek kiezen)', true, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v9', soort: 'plek', beurt: 0, plek: 2, tijd: SV }),
);
await verwacht('gast geeft zijn antwoord (artiest en titel goed)', true, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v10', soort: 'antwoord', beurt: 0, waarde: 'goed', tijd: SV }),
);
await verwacht('gast stuurt een onbekende waarde', false, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v11', soort: 'antwoord', beurt: 0, waarde: 'winnen', tijd: SV }),
);
await verwacht('gast doet een zet in Tournee', true, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v12', soort: 'tour', beurt: 102, actie: 'gebruik', keuze: 'valstrik', doel: 'p1', getal: 23, tijd: SV }),
);
await verwacht('gast stuurt in Tournee een te groot getal', false, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v13', soort: 'tour', beurt: 102, actie: 'leg', getal: 5000, tijd: SV }),
);
await verwacht('gast drukt op de buzzer van een ander', false, () =>
  doe(gast, 'PUT', `${spel}/verzoeken/${vreemde.uid}`, { id: 'v4', soort: 'buzz', beurt: 0, tijd: SV }),
);
await verwacht('verzoek zonder eerst aan te melden', false, () =>
  doe(vreemde, 'PUT', `${spel}/verzoeken/${vreemde.uid}`, { id: 'v5', soort: 'buzz', beurt: 0, tijd: SV }),
);
await verwacht('host wijzigt de spelstand', true, () => doe(host, 'PATCH', `${spel}/staat`, { beurt: 1 }));
await verwacht('host schrijft namens een gast', false, () =>
  doe(host, 'PUT', `${spel}/verzoeken/${gast.uid}`, { id: 'v6', soort: 'buzz', beurt: 0, tijd: SV }),
);
await verwacht('gast verwijdert het spel', false, () => doe(gast, 'DELETE', spel));
await verwacht('gast meldt zich af', true, () => doe(gast, 'DELETE', `${spel}/gasten/${gast.uid}`));
await verwacht('host verwijdert het spel', true, () => doe(host, 'DELETE', spel));

// De koppeling met de tv: alleen een spelcode en de servertijd.
const tvCode = Array.from({ length: 12 }, () => ALFABET[Math.floor(Math.random() * 31)]).join('');
const tv = `tv/${tvCode}`;
await verwacht('tv leest zijn eigen (nog lege) koppeling', true, () => doe(gast, 'GET', tv));
await verwacht('telefoon koppelt de tv (alleen de tijd)', true, () => doe(host, 'PUT', tv, { tijd: SV }));
await verwacht('telefoon zet een spel op de tv', true, () => doe(host, 'PUT', tv, { spel: code, tijd: SV }));
await verwacht('koppeling lezen zonder login', false, () => doe(null, 'GET', tv));
await verwacht("de lijst met alle tv's lezen", false, () => doe(gast, 'GET', 'tv'));
await verwacht('tv met een ongeldige code', false, () => doe(host, 'PUT', 'tv/kort', { tijd: SV }));
await verwacht('spel op de tv met een eigen tijd', false, () => doe(host, 'PUT', tv, { spel: code, tijd: 1 }));
await verwacht('iets anders dan een spelcode op de tv', false, () => doe(host, 'PUT', tv, { spel: 'hallo', tijd: SV }));
await verwacht('een extra veld op de tv', false, () => doe(host, 'PUT', tv, { tijd: SV, tekst: 'x' }));
await verwacht('koppeling opruimen', true, () => doe(host, 'DELETE', tv));

console.log(fouten ? `\n${fouten} regel(s) kloppen niet.` : '\nAlle regels kloppen.');
process.exit(fouten ? 1 : 0);
