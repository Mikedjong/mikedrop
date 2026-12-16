// Draait Mike Drop als geïnstalleerde app (vanaf het startscherm)?
// Feature detection: de display-mode van het manifest, plus de oudere
// navigator.standalone van Safari op de iPhone.
export function isGeinstalleerd(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || matchMedia('(display-mode: standalone)').matches;
}
