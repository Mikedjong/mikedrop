// Een gemaakt bestand (JSON-back-up, PDF) opslaan of delen.

/** Downloadt het bestand naar de telefoon (map Downloads). */
export function downloadBestand(bestand: File): void {
  const url = URL.createObjectURL(bestand);
  const a = document.createElement('a');
  a.href = url;
  a.download = bestand.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Opent het deelmenu van de telefoon. False als delen niet kan of is afgebroken. */
export async function deelBestand(bestand: File, titel: string): Promise<boolean> {
  if (!navigator.canShare?.({ files: [bestand] })) return false;
  try {
    await navigator.share({ files: [bestand], title: titel });
    return true;
  } catch {
    return false;
  }
}

export function kanBestandDelen(type: string, naam: string): boolean {
  try {
    return !!navigator.canShare?.({ files: [new File(['x'], naam, { type })] });
  } catch {
    return false;
  }
}
