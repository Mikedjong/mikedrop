// De tourkaart als SVG: het pad, de plekken, de vakken, de gouden plaat en de
// pionnen. Op een smal scherm zoomt een camera in op wie aan de beurt is en
// schuift mee met de pion; een minikaart toont dan het hele bord. Alle beweging
// (camera, pion, plaat) alleen bij "beweging mag"; anders springt het beeld.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { kleurVar, SPELERKLEUREN, type Neon } from '../onderdelen/kleuren';
import { beweging } from '../onderdelen/Effecten';
import { BORDEN, MUNTVAK, PECHVAK, PLEKKEN, type Bord as BordData, type Vak, type VakSoort } from './borden';
import { Dobbelsteen, type Worp } from './Dobbelsteen';
import { afstand, isFinale, type Beeld, type Toestand } from './motor';
import { TIJDEN, type Tempo } from './tempo';

export const VAK_INFO: Record<VakSoort, { kleur: string; label: string; naam: string }> = {
  start: { kleur: 'var(--tekst)', label: 'Start', naam: 'Start' },
  plus: { kleur: 'var(--blauw)', label: `+${MUNTVAK}`, naam: 'muntvak' },
  min: { kleur: 'var(--rood)', label: `−${PECHVAK}`, naam: 'pechvak' },
  muziek: { kleur: 'var(--violet)', label: '♪', naam: 'muziekvak' },
  event: { kleur: 'var(--oranje)', label: '?', naam: 'verrassingsvak' },
  joker: { kleur: 'var(--cyaan)', label: 'J', naam: 'jokervak' },
  duel: { kleur: 'var(--lime)', label: 'VS', naam: 'duelvak' },
  mikester: { kleur: 'var(--goud)', label: 'M!', naam: 'Mikester!-vak' },
  winkel: { kleur: 'var(--groen)', label: '€', naam: 'Platenzaak' },
  plek: { kleur: 'var(--tekst)', label: '★', naam: 'plek' },
  vlucht: { kleur: 'var(--cyaan)', label: '✈', naam: 'vliegveld' },
  val: { kleur: 'var(--rood)', label: '!', naam: 'valstrikvak' },
};

/** Kleur, teken en naam van een vak; een plekvak krijgt de kleur en naam van zijn plek. */
export function vakInfo(bord: BordData, v: Vak) {
  const plek = v.plek && bord.plekken.find((p) => p.id === v.plek);
  if (plek) return { kleur: kleurVar(plek.kleur), label: '★', naam: plek.naam };
  if (v.plek) return { kleur: kleurVar(PLEKKEN[v.plek].kleur), label: '★', naam: PLEKKEN[v.plek].naam };
  return VAK_INFO[v.soort];
}

export const spelerNeon = (index: number): Neon => SPELERKLEUREN[index % SPELERKLEUREN.length];

/** Hoeveel beeldpunten een bordeenheid minstens moet zijn om de vakken goed te lezen. */
const LEESBAAR = 0.8;
/** Verder inzoomen dan dit niet: dan zie je te weinig van de route. */
const MAX_ZOOM = 2.4;
/** Pas vanaf deze zoom loont een camera; daaronder is het hele bord leesbaar genoeg. */
const MIN_ZOOM = 1.25;

/** Hoe ver de camera inzoomt bij een vlak van `breedte` beeldpunten (1 = hele bord). */
export function cameraZoom(bordBreedte: number, breedte: number): number {
  if (!breedte) return 1;
  const nodig = Math.min(MAX_ZOOM, LEESBAAR / (breedte / bordBreedte));
  return nodig >= MIN_ZOOM ? nodig : 1;
}

/** Het midden van het camerabeeld: zo dicht mogelijk bij het doel, maar nooit buiten het bord. */
export function cameraMidden(viewBox: [number, number, number, number], zoom: number, doel: { x: number; y: number }) {
  const [x0, y0, w, h] = viewBox;
  const b = w / zoom;
  const hg = h / zoom;
  const tussen = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
  return {
    x: tussen(doel.x, x0 + b / 2, x0 + w - b / 2),
    y: tussen(doel.y, y0 + hg / 2, y0 + h - hg / 2),
    b,
    h: hg,
  };
}

/** Hoeveel vakken het nog is tot de gouden plaat, over de routes die deze speler kan betalen. */
export function totPlaat(t: Pick<Toestand, 'bordId' | 'plaatVak'>, vak: number, munten: number): number {
  const af = afstand(t.bordId, vak, t.plaatVak, munten);
  return af < Infinity ? af : afstand(t.bordId, vak, t.plaatVak);
}

/** Korte beschrijving van het bord voor schermlezers (het bord zelf is een plaatje). */
function beschrijving(t: Beeld, posities: Record<string, number>): string {
  const bord = BORDEN[t.bordId];
  const waar = t.spelers.map((s) => {
    const vak = posities[s.id] ?? s.vak;
    const v = bord.vakken[vak];
    return `${s.naam} op ${vak === bord.start ? 'Start' : v.plek ? `${PLEKKEN[v.plek].bij.replace(/^(de|het) /, 'het vak bij $1 ')}` : `een ${VAK_INFO[v.soort].naam}`}`;
  });
  const aan = t.spelers[t.aanBeurt];
  const tot = totPlaat(t, posities[aan.id] ?? aan.vak, aan.munten);
  const vallen = t.valstrikken.map((v) => {
    const eigenaar = t.spelers.find((s) => s.id === v.van)?.naam;
    const af = afstand(t.bordId, posities[aan.id] ?? aan.vak, v.vak);
    return `valstrik van ${eigenaar} ${af} vakken voor ${aan.naam}`;
  });
  return `Tourkaart ${bord.naam}. ${waar.join(', ')}. De gouden plaat ligt ${tot} vakken voor ${aan.naam}.${
    vallen.length ? ` Ook op het bord: ${vallen.join(', ')}.` : ''
  }`;
}

/** Waar elke pion staat; pionnen op hetzelfde vak naast elkaar, wie aan de beurt is vooraan. */
function pionPlekken(t: Beeld, posities: Record<string, number>, aanId: string | null) {
  const perVak = new Map<number, number[]>();
  t.spelers.forEach((s, i) => {
    const vak = posities[s.id] ?? s.vak;
    perVak.set(vak, [...(perVak.get(vak) ?? []), i]);
  });
  const pionnen = [...perVak].flatMap(([vak, wie]) =>
    wie.map((i, k) => ({
      i,
      vak,
      dx: (k - (wie.length - 1) / 2) * 15,
      dy: -30 - (wie.length > 3 ? (k % 2) * 8 : 0),
    })),
  );
  pionnen.sort((a, b) => Number(t.spelers[a.i].id === aanId) - Number(t.spelers[b.i].id === aanId));
  return pionnen;
}

/** Het hele bord in het klein (plaatje bij het kiezen van de tourkaart). */
export function BordPlaatje({ bord }: { bord: BordData }) {
  return (
    <svg className="minikaart bordplaatje" viewBox={bord.viewBox.join(' ')} aria-hidden="true" focusable="false">
      {bord.lijnen.map((l, i) => (
        <polyline key={i} className="pad" points={l.punten.map((p) => p.join(',')).join(' ')} />
      ))}
      {bord.vluchten?.map((d) => <path key={d} className="pad" d={d} />)}
      {bord.vakken.map((v, i) => (
        <circle key={i} cx={v.x} cy={v.y} r={13} style={{ '--k': vakInfo(bord, v).kleur } as CSSProperties} />
      ))}
      <circle className="mini-plaat" r={24} cx={bord.vakken[bord.plaatStart].x} cy={bord.vakken[bord.plaatStart].y} />
    </svg>
  );
}

/** Een vak aanwijzen op het bord (valstrik leggen); de camera volgt het gekozen vak. */
export type VakKiezen = { kandidaten: number[]; vak: number; bijKiezen: (vak: number) => void };

/** Naam met daaronder een of meer regels uitleg, samen gecentreerd op (x, y). */
function PlekTekst({ naam, uitleg, x, y }: { naam: string; uitleg: string[]; x: number; y: number }) {
  const boven = y + 7 - (uitleg.length * 19) / 2 - 2;
  return (
    <>
      <text x={x} y={boven} className="plek-naam">
        {naam}
      </text>
      {uitleg.map((regel, i) => (
        <text key={i} x={x} y={boven + 22 + i * 19} className="plek-uitleg">
          {regel}
        </text>
      ))}
    </>
  );
}

/** Plek op het bord als CSS-variabelen, zodat oudere tv-browsers een terugval kunnen gebruiken. */
const op = (x: number, y: number) => ({ '--x': `${x}px`, '--y': `${y}px` }) as CSSProperties;

export default function Bord({
  t,
  posities,
  kies,
  heleKaart,
  worp,
  tel = 0,
  licht,
  tempo = 'rustig',
  bijOverslaan,
}: {
  t: Beeld;
  posities: Record<string, number>;
  kies?: VakKiezen | null;
  /** Groot scherm: altijd het hele bord, zonder camera en knop. */
  heleKaart?: boolean;
  /** De grote dobbelsteen over het bord. */
  worp?: Worp | null;
  /** Aftellen boven de lopende pion. */
  tel?: number;
  /** Het vak waar de pion net landde. */
  licht?: number | null;
  tempo?: Tempo;
  /** Alleen bij de host: tik op het bord om de animatie over te slaan. */
  bijOverslaan?: (() => void) | null;
}) {
  const bord = BORDEN[t.bordId];
  const einde = t.fase.soort === 'einde' || t.fase.soort === 'bonus';
  const straal = bord.straal ?? 20;
  const dubbel = isFinale(t);
  const aanId = einde ? null : t.spelers[t.aanBeurt].id;
  const plaat = bord.vakken[t.plaatVak];
  const pionnen = pionPlekken(t, posities, aanId);

  // Hoe breed is het vlak? Daaruit volgt of de camera moet inzoomen.
  const vlak = useRef<HTMLDivElement>(null);
  const [breedte, setBreedte] = useState(0);
  const [heel, setHeel] = useState(false);
  useEffect(() => {
    const el = vlak.current;
    if (!el) return;
    const waarnemer = new ResizeObserver(([e]) => setBreedte(e.contentBoxSize?.[0]?.inlineSize ?? e.contentRect.width));
    waarnemer.observe(el);
    return () => waarnemer.disconnect();
  }, []);

  const [x0, y0, w, h] = bord.viewBox;
  const nodig = cameraZoom(w, breedte);
  const kanZoomen = nodig > 1 && !einde && !heleKaart;
  const zoom = kanZoomen && !heel ? nodig : 1;

  // De camera volgt wie aan de beurt is (ook tijdens het lopen), zonder buiten het bord te kijken.
  const aan = t.spelers[t.aanBeurt];
  const midden = cameraMidden(bord.viewBox, zoom, bord.vakken[kies?.vak ?? posities[aan.id] ?? aan.vak]);
  const camera = {
    translate: `${x0 + w / 2 - zoom * midden.x}px ${y0 + h / 2 - zoom * midden.y}px`,
    scale: `${zoom}`,
  } as CSSProperties;

  // Bij een worp hoort het bord in beeld te zijn (op een telefoon staat het onder de knoppen).
  const gooit = !!worp;
  useEffect(() => {
    if (gooit && !heleKaart) vlak.current?.scrollIntoView({ block: 'nearest', behavior: beweging() ? 'smooth' : 'auto' });
  }, [gooit, heleKaart]);

  return (
    <div
      className={kies ? 'tourkaart-vlak kiest' : 'tourkaart-vlak'}
      ref={vlak}
      style={{ '--stap': `${TIJDEN[tempo].stap}ms`, '--rol': `${TIJDEN[tempo].rollen}ms`, '--spelerkleur': kleurVar(spelerNeon(t.aanBeurt)) } as CSSProperties}
    >
      <svg className="tourkaart" viewBox={bord.viewBox.join(' ')} role="img" aria-label={beschrijving(t, posities)}>
        <g className="camera" style={camera}>
          {bord.gebieden?.map((g) => (
            <g key={g.naam} className="gebied" style={{ '--k': kleurVar(g.kleur) } as CSSProperties}>
              <rect x={g.x} y={g.y} width={g.b} height={g.h} rx={34} />
              <PlekTekst naam={g.naam} uitleg={g.uitleg} x={g.tx} y={g.ty} />
            </g>
          ))}

          {bord.lijnen.map((l, i) => (
            <polyline key={i} className={l.stippel ? 'pad stippel' : 'pad'} points={l.punten.map((p) => p.join(',')).join(' ')} />
          ))}

          {bord.vluchten?.map((d) => <path key={d} className="vluchtlijn" d={d} />)}

          {bord.plekken.map((p) => (
            <g key={p.naam} className={p.klein ? 'plek klein' : 'plek'} style={{ '--k': kleurVar(p.kleur) } as CSSProperties}>
              <rect x={p.x} y={p.y} width={p.b} height={p.h} rx={18} />
              <PlekTekst naam={p.naam} uitleg={p.uitleg} x={p.x + p.b / 2} y={p.y + p.h / 2} />
            </g>
          ))}

          {bord.vakken.map((v, i) => {
            const info = vakInfo(bord, v);
            const mag = kies?.kandidaten.includes(i);
            // In de finale tellen munt- en pechvakken dubbel: dat staat er dan ook op.
            const label = dubbel && v.soort === 'plus' ? `+${MUNTVAK * 2}` : dubbel && v.soort === 'min' ? `−${PECHVAK * 2}` : info.label;
            return (
              <g
                key={i}
                className={`vak vak-${v.soort}${i === t.plaatVak ? ' met-plaat' : ''}${mag ? ' mag' : ''}${i === licht ? ' licht' : ''}`}
                style={{ '--k': info.kleur } as CSSProperties}
                onClick={mag ? () => kies!.bijKiezen(i) : undefined}
              >
                {/* Ruim tikvlak om het vak heen. */}
                {mag && <circle cx={v.x} cy={v.y} r={30} className="tikvlak" />}
                <circle cx={v.x} cy={v.y} r={straal} />
                <text x={v.x} y={v.y} className={label.length > 2 ? 'vak-label lang' : 'vak-label'}>
                  {label}
                </text>
              </g>
            );
          })}

          {bord.bordjes?.map((b) => (
            <g key={b.tekst} className="bordje">
              <rect x={b.x - 62} y={b.y - 15} width={124} height={30} rx={15} />
              <text x={b.x} y={b.y}>
                {b.tekst}
              </text>
            </g>
          ))}

          {/* Valstrikken: een klem in de kleur van de eigenaar, linksonder op het vak. */}
          {t.valstrikken.map((val) => {
            const v = bord.vakken[val.vak];
            const i = t.spelers.findIndex((s) => s.id === val.van);
            return (
              <g
                key={val.vak}
                className="valstrik"
                style={{ '--k': kleurVar(spelerNeon(Math.max(0, i))), ...op(v.x - 10, v.y + 14) } as CSSProperties}
              >
                <g className="valstrik-lijf">
                  <path d="M0 -14 L14 11 H-14 Z" />
                  <text y={4}>!</text>
                </g>
              </g>
            );
          })}
          {kies && <circle className="gekozen-vak" r={28} style={op(bord.vakken[kies.vak].x, bord.vakken[kies.vak].y)} />}

          {/* De gouden plaat: een plaatje met gloed bovenop zijn vak. Verhuist hij, dan zweeft hij erheen. */}
          <g className="gouden-plaat" style={op(plaat.x + 17, plaat.y + 17)}>
            <circle r={13} className="plaat-rand" />
            <circle r={4} className="plaat-midden" />
          </g>

          {pionnen.map(({ i, vak, dx, dy }) => {
            const s = t.spelers[i];
            const v = bord.vakken[vak];
            const loopt = posities[s.id] !== undefined;
            return (
              <g
                key={s.id}
                data-pion={s.id}
                className={s.id === aanId ? 'pion aan-beurt' : 'pion'}
                style={
                  {
                    '--k': kleurVar(spelerNeon(i)),
                    ...op(v.x + dx, v.y + dy),
                  } as CSSProperties
                }
              >
                {/* Bij elke stap een nieuw lijf, zodat het sprongetje opnieuw start. */}
                <g key={loopt ? vak : 'staat'} className={loopt ? 'pion-lijf hop' : 'pion-lijf'}>
                  <path d="M0 14 L-9 2 A12 12 0 1 1 9 2 Z" />
                  <text y={-3} className="pion-letter">
                    {s.naam.slice(0, 1).toUpperCase()}
                  </text>
                </g>
                {s.id === aanId && tel > 0 && (
                  <g className="pion-tel" aria-hidden="true">
                    <circle cy={-34} r={15} />
                    <text y={-34}>{tel}</text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {worp && (
        <div className="worp-laag" aria-hidden="true">
          <div className={worp.rolt ? 'worp rolt' : 'worp'}>
            {worp.ogen.map((ogen, i) => (
              <Dobbelsteen key={i} ogen={ogen} rolt={worp.rolt} />
            ))}
          </div>
        </div>
      )}
      {bijOverslaan && <button type="button" className="overslaan-laag" aria-label="Animatie overslaan" onClick={bijOverslaan} />}

      {kanZoomen && (
        <div className="kaartvoet">
          {zoom > 1 && (
            <svg className="minikaart" viewBox={bord.viewBox.join(' ')} aria-hidden="true" focusable="false">
              {bord.lijnen.map((l, i) => (
                <polyline key={i} className="pad" points={l.punten.map((p) => p.join(',')).join(' ')} />
              ))}
              {bord.vakken.map((v, i) => (
                <circle key={i} cx={v.x} cy={v.y} r={11} style={{ '--k': vakInfo(bord, v).kleur } as CSSProperties} />
              ))}
              <circle className="mini-plaat" r={22} style={{ translate: `${plaat.x}px ${plaat.y}px` }} />
              {pionnen.map(({ i, vak, dx }) => {
                const v = bord.vakken[vak];
                return (
                  <circle
                    key={t.spelers[i].id}
                    className="mini-pion"
                    r={17}
                    style={
                      {
                        '--k': kleurVar(spelerNeon(i)),
                        translate: `${v.x + dx}px ${v.y - 6}px`,
                      } as CSSProperties
                    }
                  />
                );
              })}
              <rect
                className="mini-raam"
                width={midden.b}
                height={midden.h}
                rx={14}
                style={{
                  translate: `${midden.x - midden.b / 2}px ${midden.y - midden.h / 2}px`,
                }}
              />
            </svg>
          )}

          <button type="button" className="knop klein kaartknop" aria-pressed={heel} onClick={() => setHeel((x) => !x)}>
            Hele kaart
          </button>
        </div>
      )}
    </div>
  );
}
