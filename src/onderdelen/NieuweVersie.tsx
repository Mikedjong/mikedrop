// Melding als er een nieuwe versie van de app klaarstaat (na een update op GitHub Pages).
// Een vaste melding bovenaan in plaats van een toast die verdwijnt: dit moet je zien.
// Vernieuwen is veilig: het spel en de kaartsets staan op het toestel.
import { useEffect, useState } from 'react';
import { NIEUWE_VERSIE, nieuweVersieKlaar } from '../serviceWorker';
import { isTvPagina } from '../online/config';

export default function NieuweVersie() {
  const [klaar, setKlaar] = useState(nieuweVersieKlaar);
  const [weg, setWeg] = useState(false);

  useEffect(() => {
    const zet = () => setKlaar(true);
    window.addEventListener(NIEUWE_VERSIE, zet);
    return () => window.removeEventListener(NIEUWE_VERSIE, zet);
  }, []);

  // De tv ververst zichzelf op het wachtscherm (TvScherm): daar geen melding.
  if (isTvPagina()) return null;

  // De status-regio staat er altijd, zodat schermlezers de melding voorlezen.
  return (
    <div className="versie-plek" role="status">
      {klaar && !weg && (
        <div className="versie-melding">
          <p>
            Er is een nieuwe versie van Mike Drop. <span className="klein-tekst">Je spel blijft bewaard.</span>
          </p>
          <div className="versie-knoppen">
            <button type="button" className="knop" onClick={() => location.reload()}>
              Vernieuwen
            </button>
            <button type="button" className="knop secundair" onClick={() => setWeg(true)}>
              Later
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
