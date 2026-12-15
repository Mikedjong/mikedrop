// Een PDF maken van een set om de kaarten te printen, met printcorrectie en testpagina.
import { useEffect, useId, useMemo, useState } from 'react';
import type { Kaart, KaartSet } from '../data/model';
import { haalSet } from '../data/opslag';
import { PER_VEL, type Printcorrectie } from '../kaarten/pdfOpmaak';
import { bewaarPrintcorrectie, leesMm, leesPrintcorrectie, MAX_CORRECTIE } from '../kaarten/printOpslag';
import { deelBestand, downloadBestand, kanBestandDelen } from '../onderdelen/bestand';
import { enterBevestigt } from '../onderdelen/toetsen';
import { ga } from '../router';

type Keuze = 'alle' | 'gecontroleerd' | 'vanaf';

const getal = (n: number) => String(n).replace('.', ',');
const vellenTekst = (n: number) => {
  const v = Math.ceil(n / PER_VEL);
  return `${n} ${n === 1 ? 'kaart' : 'kaarten'} op ${v} ${v === 1 ? 'vel' : 'vellen'}`;
};

export default function PdfMaken({ id }: { id: string }) {
  const formId = useId();
  const [set, setSet] = useState<KaartSet | null | undefined>(undefined);
  const [keuze, setKeuze] = useState<Keuze>('alle');
  const [vanaf, setVanaf] = useState('');
  const [correctie, setCorrectie] = useState(() => {
    const c = leesPrintcorrectie();
    return { dx: getal(c.dx), dy: getal(c.dy) };
  });
  const [bezig, setBezig] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const [klaar, setKlaar] = useState<File | null>(null);
  const kanDelen = useMemo(() => kanBestandDelen('application/pdf', 'test.pdf'), []);

  useEffect(() => {
    haalSet(id).then((s) => setSet(s ?? null));
  }, [id]);

  const metJaar = useMemo(
    () =>
      (set?.kaarten ?? [])
        .filter((k) => k.jaar > 0)
        .toSorted((a, b) => a.id.localeCompare(b.id, 'nl', { numeric: true })),
    [set],
  );
  const zonderJaar = (set?.kaarten.length ?? 0) - metJaar.length;
  const ongecontroleerd = metJaar.filter((k) => !k.jaarGecontroleerd).length;
  const vanafNr = Number(vanaf);

  const gekozen: Kaart[] = useMemo(() => {
    if (keuze === 'gecontroleerd') return metJaar.filter((k) => k.jaarGecontroleerd);
    if (keuze === 'vanaf') return Number.isInteger(vanafNr) && vanafNr > 0 ? metJaar.filter((k) => Number(k.id) >= vanafNr) : [];
    return metJaar;
  }, [keuze, metJaar, vanafNr]);

  /** De printcorrectie uit de velden, of null (met foutmelding) als die niet klopt. */
  function correctieUitVelden(): Printcorrectie | null {
    const dx = leesMm(correctie.dx);
    const dy = leesMm(correctie.dy);
    if (dx === null || dy === null) {
      setFout(`Vul bij de printcorrectie een getal in tussen -${MAX_CORRECTIE} en ${MAX_CORRECTIE} mm, bijvoorbeeld 1,5 of -2.`);
      return null;
    }
    bewaarPrintcorrectie({ dx, dy });
    return { dx, dy };
  }

  async function maak(wat: 'kaarten' | 'test') {
    setFout(null);
    setKlaar(null);
    const c = correctieUitVelden();
    if (!c || !set) return;
    if (wat === 'kaarten' && !gekozen.length) {
      setFout(keuze === 'vanaf' ? 'Vul een kaartnummer in waarvan er kaarten zijn.' : 'Er zijn geen kaarten om te printen.');
      return;
    }
    setBezig(wat === 'kaarten' ? `PDF maken (${vellenTekst(gekozen.length)})…` : 'Testpagina maken…');
    try {
      // Pas nu de (grote) PDF-code laden.
      const pdf = await import('../kaarten/pdf');
      const bytes = wat === 'kaarten' ? await pdf.maakKaartenPdf(set, gekozen, c) : await pdf.maakTestpagina(c);
      const naam = wat === 'kaarten' ? `mikester-${set.id}.pdf` : 'mikester-testpagina.pdf';
      const bestand = new File([bytes as BlobPart], naam, { type: 'application/pdf' });
      setKlaar(bestand);
      downloadBestand(bestand);
    } catch (e) {
      setFout(`De PDF kon niet worden gemaakt: ${(e as Error).message}`);
    } finally {
      setBezig(null);
    }
  }

  if (set === undefined) return <div className="laden">Laden…</div>;
  if (set === null) {
    return (
      <main className="scherm">
        <button type="button" className="terug" onClick={() => ga('/sets')}>
          ← Kaartsets
        </button>
        <div className="melding fout">Deze set bestaat niet (meer).</div>
      </main>
    );
  }

  return (
    <main className="scherm">
      <button type="button" className="terug" onClick={() => ga(`/set/${encodeURIComponent(set.id)}`)}>
        ← {set.naam}
      </button>
      <h1 className="paginatitel">Kaarten printen</h1>

      <div className="melding info">
        <strong>Print op werkelijke grootte (100%), dubbelzijdig, lange zijde.</strong> Kaarten van 5 × 5 cm, 20 per
        A4. Elk vel heeft een voorkant (QR-code) en een achterkant (jaar, titel, artiest). Knip langs de lijnen.
      </div>

      <form
        className="kaart knoppen"
        aria-labelledby={`${formId}-kop`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          maak('kaarten');
        }}
      >
        <h2 id={`${formId}-kop`} style={{ margin: 0 }}>
          {set.naam}
        </h2>

        <fieldset className="kale-groep knoppen">
          <legend className="label">Welke kaarten?</legend>
          <label className="keuze">
            <input type="radio" name="kaarten" value="alle" checked={keuze === 'alle'} onChange={() => setKeuze('alle')} />
            <span>
              Alle kaarten <span className="klein-tekst">· {vellenTekst(metJaar.length)}</span>
            </span>
          </label>
          <label className="keuze">
            <input
              type="radio"
              name="kaarten"
              value="gecontroleerd"
              checked={keuze === 'gecontroleerd'}
              onChange={() => setKeuze('gecontroleerd')}
            />
            <span>
              Alleen met gecontroleerd jaartal{' '}
              <span className="klein-tekst">· {vellenTekst(metJaar.length - ongecontroleerd)}</span>
            </span>
          </label>
          <label className="keuze">
            <input type="radio" name="kaarten" value="vanaf" checked={keuze === 'vanaf'} onChange={() => setKeuze('vanaf')} />
            <span>
              Vanaf kaartnummer… <span className="klein-tekst">· bijv. nieuwe kaarten na het bijwerken</span>
            </span>
          </label>
          {keuze === 'vanaf' && (
            <div className="getalregel">
              <label htmlFor={`${formId}-vanaf`}>Eerste kaartnummer</label>
              <input
                id={`${formId}-vanaf`}
                name="vanaf"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoComplete="off"
                enterKeyHint="done"
                value={vanaf}
                onChange={(e) => setVanaf(e.target.value.replace(/\D/g, ''))}
                onKeyDown={enterBevestigt}
              />
            </div>
          )}
          {keuze === 'vanaf' && vanaf && (
            <p className="klein-tekst" style={{ margin: 0 }}>
              {vellenTekst(gekozen.length)}
            </p>
          )}
          {keuze !== 'gecontroleerd' && ongecontroleerd > 0 && (
            <p className="klein-tekst" style={{ margin: 0 }}>
              Let op: {ongecontroleerd} {ongecontroleerd === 1 ? 'jaartal is' : 'jaartallen zijn'} nog niet
              gecontroleerd. Geprinte kaarten pas je niet meer aan.
            </p>
          )}
          {zonderJaar > 0 && (
            <p className="klein-tekst" style={{ margin: 0 }}>
              {zonderJaar} {zonderJaar === 1 ? 'kaart heeft' : 'kaarten hebben'} geen jaartal en {zonderJaar === 1 ? 'wordt' : 'worden'}{' '}
              overgeslagen.
            </p>
          )}
        </fieldset>

        <fieldset className="kale-groep knoppen">
          <legend className="label">Printcorrectie (achterkant verschuiven)</legend>
          <p className="klein-tekst" style={{ margin: 0 }}>
            Bijna elke printer zet de achterkant een beetje scheef. Print eerst de testpagina en houd het vel tegen het
            licht: op de linialen lees je de twee getallen af. Vul ze hier in. Ze worden bewaard voor alle sets.
          </p>
          {(
            [
              ['dx', 'Horizontaal (mm)'],
              ['dy', 'Verticaal (mm)'],
            ] as const
          ).map(([sleutel, tekst]) => (
            <div key={sleutel} className="getalregel">
              <label htmlFor={`${formId}-${sleutel}`}>{tekst}</label>
              <input
                id={`${formId}-${sleutel}`}
                name={sleutel}
                type="text"
                inputMode="decimal"
                maxLength={5}
                autoComplete="off"
                enterKeyHint="done"
                value={correctie[sleutel]}
                onChange={(e) => {
                  setFout(null);
                  setCorrectie((c) => ({ ...c, [sleutel]: e.target.value.replace(/[^\d,.+-]/g, '') }));
                }}
                onKeyDown={enterBevestigt}
              />
            </div>
          ))}
          <button type="button" className="knop secundair klein" onClick={() => maak('test')} disabled={!!bezig}>
            Testpagina maken
          </button>
        </fieldset>

        <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
        <div role="status">
          {bezig && <div className="melding info">{bezig}</div>}
          {klaar && !bezig && (
            <div className="melding info knoppen">
              <span>
                <strong>{klaar.name}</strong> staat in je Downloads. Open het bestand en kies Afdrukken.
              </span>
              <div className="rij">
                <button type="button" className="knop secundair klein" onClick={() => downloadBestand(klaar)}>
                  Opnieuw downloaden
                </button>
                {kanDelen && (
                  <button type="button" className="knop secundair klein" onClick={() => deelBestand(klaar, klaar.name)}>
                    Delen
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <button type="submit" className="knop" disabled={!!bezig}>
          PDF maken
        </button>
      </form>
    </main>
  );
}
