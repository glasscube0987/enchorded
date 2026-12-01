/**
 * PDF:n tiedostonimi laulun nimestä.
 *
 * Jakovalikkoon nimi menee sellaisenaan. Lataukseen tehdään ääkkösetön
 * versio: Chromium hylkäsi latauksen nimen jossa oli ä tai ö ja tallensi
 * tiedoston nimellä «download» ilman päätettä.
 */

/** Kielletyt merkit pois, tyhjästä «laulu». */
export function pdfNimi(otsikko: string): string {
  const siisti = otsikko.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim();
  return `${siisti || 'laulu'}.pdf`;
}

/** Sama nimi ASCII-merkein: ä → a, ö → o, å → a; muut ei-ASCII-merkit pois. */
export function asciiNimi(nimi: string): string {
  const taitettu = nimi
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return taitettu === '.pdf' || !taitettu ? 'laulu.pdf' : taitettu;
}
