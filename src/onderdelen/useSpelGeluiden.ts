// Geluiden bij veranderingen in de openbare spelstand (gasten en tafelscherm).
import { useEffect, useRef } from 'react';
import type { PubliekeStaat } from '../online/protocol';
import { trillen } from './Effecten';
import { speel } from './geluid';

/**
 * Geluid (en trillen) bij wat er in het online spel gebeurt: op de telefoon van een
 * gast, en op het tafelscherm (dan zonder `spelerId`: alles klinkt).
 * Bij het openen van het scherm niets afspelen: alleen bij veranderingen.
 */
export function useSpelGeluiden(
  staat: PubliekeStaat,
  { spelerId, mijnBeurt = false }: { spelerId?: string; mijnBeurt?: boolean },
  bijMikeDrop: () => void,
) {
  const vorige = useRef<PubliekeStaat | null>(null);
  useEffect(() => {
    const v = vorige.current;
    vorige.current = staat;
    if (!v) return;
    const nieuweBeurt = v.beurtNr !== staat.beurtNr;
    if (staat.fase === 'luisteren' && (v.fase !== 'luisteren' || nieuweBeurt)) speel('trek');
    if (staat.onthuld && !v.onthuld) {
      speel('omdraai');
      speel(staat.onthuld.uitslag.goed ? 'goed' : 'fout', 0.25);
      if (mijnBeurt) trillen(staat.onthuld.uitslag.goed ? 60 : [40, 60, 40]);
    }
    if (staat.onthuld?.antwoord === 'mikedrop' && v.onthuld?.antwoord !== 'mikedrop') {
      speel('mikedrop');
      trillen([80, 40, 80, 40, 200]);
      bijMikeDrop();
    }
    if (!nieuweBeurt && staat.hints.length > v.hints.length) speel('joker');
    if (!nieuweBeurt && staat.stelers.length > v.stelers.length) speel('stelen');
    // Een ander drukte op "Ik weet het!" (je eigen buzzer klonk al bij het drukken).
    if (!nieuweBeurt && staat.buzzers.slice(v.buzzers.length).some((b) => b !== spelerId)) speel('buzzer');
    if (staat.winnaar && !v.winnaar) speel('doel', 0.8);
    if (staat.winnaarTonen && !v.winnaarTonen) {
      // Tromgeroffel bij "En de winnaar is…", fanfare zodra de naam verschijnt.
      speel('tromgeroffel', 0.2);
      speel('fanfare', 1.65);
      setTimeout(() => trillen([90, 50, 90, 50, 250]), 1600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staat]);
}
