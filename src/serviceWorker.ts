// Registreert de service worker (offline werken + installeren).
// De CSP dwingt Trusted Types af; daarom gaat de script-URL door een policy
// die alleen onze eigen sw.js doorlaat (Modern Web Guidance: security §3.3).

type TrustedTypesFabriek = {
  createPolicy: (
    naam: string,
    regels: { createScriptURL: (url: string) => string },
  ) => { createScriptURL: (url: string) => unknown };
};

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

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register((policy ? policy.createScriptURL(url) : url) as string, {
        scope: import.meta.env.BASE_URL,
      })
      .catch(() => {
        // Zonder service worker werkt de app nog steeds, alleen niet offline.
      });
  });
}
