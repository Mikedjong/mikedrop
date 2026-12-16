// Vraag de browser om de gegevens van Mike Drop (kaartsets, spel) niet zelf op te ruimen
// als de telefoon weinig ruimte heeft, of als de app een tijd niet gebruikt is (Safari).
// Er komt geen vraag in beeld: Chrome en Safari beslissen dit zelf, en een geïnstalleerde
// app krijgt het meestal.
export async function vraagBlijvendeOpslag(): Promise<boolean | null> {
  const opslag = navigator.storage;
  if (!opslag?.persist || !opslag.persisted) return null;
  try {
    return (await opslag.persisted()) || (await opslag.persist());
  } catch {
    return null;
  }
}