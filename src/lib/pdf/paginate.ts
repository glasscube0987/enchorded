/**
 * Sivutus: mistä kohdasta lehti katkeaa seuraavalle sivulle.
 *
 * Katko tulee aina rivien väliin, ei rivin keskelle. Osio pidetään
 * kokonaisena jos se mahtuu yhdelle sivulle – sama sääntö kuin tulosteen
 * `break-inside: avoid` – jottei kertosäe katkea kesken. Sivua pidempi osio
 * katkeaa riveittäin.
 */

export interface Lohko {
  alku: number;
  loppu: number;
  /** Osion tunniste; saman osion lohkot pidetään yhdessä jos mahdollista. */
  osio: number;
}

/** Sivujen alkukohdat samassa yksikössä kuin lohkot. Ensimmäinen on ensimmäisen lohkon alku. */
export function sivuta(lohkot: Lohko[], korkeus: number): number[] {
  if (lohkot.length === 0) return [0];
  const alut = [lohkot[0].alku];
  let sivu = lohkot[0].alku;
  let i = 0;
  while (i < lohkot.length) {
    // Osion lohkot peräkkäin.
    let j = i;
    while (j + 1 < lohkot.length && lohkot[j + 1].osio === lohkot[i].osio) j++;
    const osioAlku = lohkot[i].alku;
    const osioLoppu = lohkot[j].loppu;
    if (osioLoppu - sivu <= korkeus) {
      i = j + 1;
      continue;
    }
    if (osioLoppu - osioAlku <= korkeus && osioAlku > sivu) {
      // Koko osio seuraavalle sivulle.
      sivu = osioAlku;
      alut.push(sivu);
      i = j + 1;
      continue;
    }
    // Liian pitkä osio: rivi kerrallaan.
    for (let k = i; k <= j; k++) {
      if (lohkot[k].loppu - sivu > korkeus && lohkot[k].alku > sivu) {
        sivu = lohkot[k].alku;
        alut.push(sivu);
      }
    }
    i = j + 1;
  }
  return alut;
}
