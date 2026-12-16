// Registreert de service worker (offline werken + installeren).
// De CSP dwingt Trusted Types af; daarom gaat de script-URL door een policy
// die alleen onze eigen sw.js doorlaat (Modern Web Guidance: security §3.3).

type TrustedTypesFabriek = {
  createPolicy: (
    naam: string,
    regels: { createScriptURL: (url: string) => string },
  ) => { createScriptURL: (url: string) => unknown };
};

/** Event op window: er staat een nieuwe versie van de app klaar. */
export const NIEUWE_VERSIE = 'mikester-nieuwe-versie';
let nieuweVersie = false;
export const nieuweVersieKlaar = () => nieuweVersie;

/** Elk half uur, en als je terugkomt in de app, kijken of er een nieuwe versie is. */
const KIJK_ELKE_MS = 30 * 60 * 1000;

export function registreerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  const url = `${import.meta.env.BASE_URL}sw.js`;
  const tt = (window as unknown as { trustedTypes?: TrustedTypesFabriek }).trustedTypes;
  const policy = tt?.createPolicy('mikester-sw', {
    createScriptURL(invoer) {
      if (invoer !== url) throw new TypeError(`Script niet toegestaan: ${invoer}`);
      return invoer;
    },
  });

  // Een nieuwe service worker neemt het over (na een update op GitHub Pages). De pagina
  // draait dan nog de oude versie: melden, zodat je kunt vernieuwen. Niet bij de allereerste
  // installatie (toen was er nog geen service worker).
  const hadAl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadAl || nieuweVersie) return;
    nieuweVersie = true;
    window.dispatchEvent(new Event(NIEUWE_VERSIE));
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register((policy ? policy.createScriptURL(url) : url) as string, {
        scope: import.meta.env.BASE_URL,
      })
      .then((registratie) => {
        // Oudere versies van de service worker wachten op dit bericht voordat ze
        // het overnemen; de nieuwe nemen het meteen over.
        const activeer = (w: ServiceWorker | null) => w?.postMessage({ type: 'SKIP_WAITING' });
        activeer(registratie.waiting);
        registratie.addEventListener('updatefound', () => {
          const nieuw = registratie.installing;
          nieuw?.addEventListener('statechange', () => {
            if (nieuw.state === 'installed' && navigator.serviceWorker.controller) activeer(nieuw);
          });
        });

        // Een tabblad dat lang openstaat (laptop) laadt geen nieuwe pagina's: zelf kijken.
        const kijk = () => {
          if (document.visibilityState === 'visible') registratie.update().catch(() => {});
        };
        document.addEventListener('visibilitychange', kijk);
        setInterval(kijk, KIJK_ELKE_MS);
      })
      .catch(() => {
        // Zonder service worker werkt de app nog steeds, alleen niet offline.
      });
  });
}
