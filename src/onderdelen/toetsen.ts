import type { KeyboardEvent } from 'react';

/**
 * Enter om een veld te bevestigen, maar niet tijdens het samenstellen van tekens
 * via een IME (Modern Web Guidance: ime-safe-enter-submit). keyCode 229 vangt
 * de volgorde-fout in Safari af.
 */
export function enterBevestigt(e: KeyboardEvent<HTMLInputElement>): void {
  if (isEnter(e)) e.currentTarget.blur();
}

/** True bij een echte Enter (geen IME-bevestiging). Voorkomt ook het standaardgedrag. */
export function isEnter(e: KeyboardEvent<HTMLInputElement>): boolean {
  if (e.key !== 'Enter') return false;
  e.preventDefault();
  return !(e.nativeEvent.isComposing || e.keyCode === 229);
}
