// De tourkaart als SVG: het pad, de plekken, de vakken, de gouden plaat en de
// pionnen. De pionnen schuiven met `translate` (alleen bij "beweging mag").
import type { CSSProperties } from 'react';
import { kleurVar, SPELERKLEUREN, type Neon } from '../onderdelen/kleuren';
import { BORDEN, MUNTVAK, PECHVAK, type Bord as BordData, type Vak, type VakSoort } from './borden';
import { afstand, type Toestand } from './motor';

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
};

/** Kleur, teken en naam van een vak; een plekvak krijgt de kleur en naam van zijn plek. */
export function vakInfo(bord: BordData, v: Vak) {
  const plek = v.plek && bord.plekken.find((p) => p.id === v.plek);
  if (plek) return { kleur: kleurVar(plek.kleur), label: '★', naam: plek.naam };
  return VAK_INFO[v.soort];
}

export const spelerNeon = (index: number): Neon => SPELERKLEUREN[index % SPELERKLEUREN.length];

/** Korte beschrijving van het bord voor schermlezers (het bord zelf is een plaatje). */
function beschrijving(t: Toestand, posities: Record<string, number>): string {
  const bord = BORDEN[t.bordId];
  const waar = t.spelers.map((s) => {
    const vak = posities[s.id] ?? s.vak;
    const v = bord.vakken[vak];
    return `${s.naam} op ${vak === bord.start ? 'Start' : v.plek ? `de ${vakInfo(bord, v).naam}` : `een ${VAK_INFO[v.soort].naam}`}`;
  });
  const aan = t.spelers[t.aanBeurt];
  const tot = afstand(t.bordId, posities[aan.id] ?? aan.vak, t.plaatVak);
  return `Tourkaart ${bord.naam}. ${waar.join(', ')}. De gouden plaat ligt ${tot} vakken voor ${aan.naam}.`;
}

export default function Bord({ t, posities }: { t: Toestand; posities: Record<string, number> }) {
  const bord = BORDEN[t.bordId];
  const aanId = t.fase.soort === 'einde' ? null : t.spelers[t.aanBeurt].id;
  const plaat = bord.vakken[t.plaatVak];

  // Pionnen op hetzelfde vak naast elkaar; wie aan de beurt is staat vooraan.
  const perVak = new Map<number, number[]>();
  t.spelers.forEach((s, i) => {
    const vak = posities[s.id] ?? s.vak;
    perVak.set(vak, [...(perVak.get(vak) ?? []), i]);
  });
  const pionnen = [...perVak].flatMap(([vak, wie]) =>
    wie.map((i, k) => ({ i, vak, dx: (k - (wie.length - 1) / 2) * 15, dy: -30 - (wie.length > 3 ? (k % 2) * 8 : 0) })),
  );
  pionnen.sort((a, b) => Number(t.spelers[a.i].id === aanId) - Number(t.spelers[b.i].id === aanId));

  return (
    <svg className="tourkaart" viewBox={bord.viewBox.join(' ')} role="img" aria-label={beschrijving(t, posities)}>
      {bord.lijnen.map((l, i) => (
        <polyline key={i} className={l.stippel ? 'pad stippel' : 'pad'} points={l.punten.map((p) => p.join(',')).join(' ')} />
      ))}

      {bord.plekken.map((p) => (
        <g key={p.naam} className="plek" style={{ '--k': kleurVar(p.kleur) } as CSSProperties}>
          <rect x={p.x} y={p.y} width={p.b} height={p.h} rx={18} />
          <text x={p.x + p.b / 2} y={p.y + p.h / 2 - 4} className="plek-naam">
            {p.naam}
          </text>
          <text x={p.x + p.b / 2} y={p.y + p.h / 2 + 18} className="plek-uitleg">
            {p.uitleg}
          </text>
        </g>
      ))}

      {bord.vakken.map((v, i) => {
        const info = vakInfo(bord, v);
        return (
          <g key={i} className={`vak vak-${v.soort}${i === t.plaatVak ? ' met-plaat' : ''}`} style={{ '--k': info.kleur } as CSSProperties}>
            <circle cx={v.x} cy={v.y} r={20} />
            <text x={v.x} y={v.y} className={info.label.length > 2 ? 'vak-label lang' : 'vak-label'}>
              {info.label}
            </text>
          </g>
        );
      })}

      {/* De gouden plaat: een plaatje met gloed bovenop zijn vak. */}
      <g className="gouden-plaat" style={{ translate: `${plaat.x + 17}px ${plaat.y + 17}px` }}>
        <circle r={13} className="plaat-rand" />
        <circle r={4} className="plaat-midden" />
      </g>

      {pionnen.map(({ i, vak, dx, dy }) => {
        const s = t.spelers[i];
        const v = bord.vakken[vak];
        return (
          <g
            key={s.id}
            className={s.id === aanId ? 'pion aan-beurt' : 'pion'}
            style={{ '--k': kleurVar(spelerNeon(i)), translate: `${v.x + dx}px ${v.y + dy}px` } as CSSProperties}
          >
            <path d="M0 14 L-9 2 A12 12 0 1 1 9 2 Z" />
            <text y={-3} className="pion-letter">
              {s.naam.slice(0, 1).toUpperCase()}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
