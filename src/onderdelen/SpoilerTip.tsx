// De tip bij de eerste keer spelen: de telefoon zelf kan het nummer verraden.
import { useState } from 'react';
import { leesInstellingen, wijzigInstellingen } from '../spel/spelOpslag';

export function SpoilerTip() {
  const [gezien, setGezien] = useState(() => leesInstellingen().spoilertipGezien);
  if (gezien) return null;
  return (
    <div className="melding info knoppen">
      <strong>Tip voordat je begint</strong>
      <span>
        Spotify toont de titel in je meldingenbalk. Trek die tijdens het spel niet omlaag en houd Mike Drop open (dan
        gaat je scherm niet op slot). Leg je telefoon weg van de anderen: ook een smartwatch of een speaker met display
        kan het nummer verraden. Zet de meldingen van Spotify niet uit, want dan kan Spotify niet afspelen.
      </span>
      <button
        type="button"
        className="knop secundair klein"
        onClick={() => {
          wijzigInstellingen({ spoilertipGezien: true });
          setGezien(true);
        }}
      >
        Begrepen
      </button>
    </div>
  );
}
