import type { KeyboardEvent } from 'react';

/**
 * Enter om een veld te bevestigen, maar niet tijdens het samenstellen van tekens
 * via een IME (Modern Web Guidance: ime-safe-enter-submit). keyCode 229 vangt
 * de volgorde-fout in Safari af.
 */
export function enterBevestigt(e: KeyboardEvent<HTMLInputElement>): void {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
  e.currentTarget.blur();
}
