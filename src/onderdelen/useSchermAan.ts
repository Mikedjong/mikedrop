// Houdt het scherm aan zolang het speelscherm open is (Screen Wake Lock API).
// De browser laat het slot los als de app naar de achtergrond gaat; daarom
// vragen we het opnieuw aan zodra de app weer zichtbaar is.
import { useEffect } from 'react';

export function useSchermAan(actief = true) {
  useEffect(() => {
    if (!actief || !('wakeLock' in navigator)) return;
    let slot: WakeLockSentinel | null = null;
    let gestopt = false;

    async function vraag() {
      if (gestopt || document.visibilityState !== 'visible' || (slot && !slot.released)) return;
      try {
        slot = await navigator.wakeLock.request('screen');
      } catch {
        // Bijv. batterijbesparing: dan gaat het scherm gewoon uit zoals normaal.
      }
    }

    vraag();
    document.addEventListener('visibilitychange', vraag);
    return () => {
      gestopt = true;
      document.removeEventListener('visibilitychange', vraag);
      slot?.release().catch(() => {});
    };
  }, [actief]);
}
