/**
 * Buildin tunnisteet: versio `package.json`ista, commit ja build-päivä. Vite
 * kirjoittaa ne (`vite.config.ts`, `define`), jotta palautteesta ja
 * kaatumisesta tiedetään mikä julkaisu oli kyseessä.
 *
 * Versio nousee eristä: erä nostaa minoria, korjausjulkaisu patchia. Sama
 * numero on muutoslokin ensimmäisessä merkinnässä (`muutokset.ts`), ja
 * yksikkötesti pitää ne yhdessä.
 */
declare const __VERSIO__: string | undefined;
declare const __COMMIT__: string | undefined;
declare const __BUILD_PVM__: string | undefined;

export const VERSIO = typeof __VERSIO__ !== 'undefined' ? __VERSIO__ : '0.0.0';
export const COMMIT = typeof __COMMIT__ !== 'undefined' ? __COMMIT__ : '';
export const BUILD_PVM = typeof __BUILD_PVM__ !== 'undefined' ? __BUILD_PVM__ : '';

/**
 * ISO-päivä (`2026-12-02`) aikaleimaksi paikallisen keskiyön mukaan. `Date.parse`
 * tulkitsisi sen UTC:nä, ja länteen päin päiväys näkyisi edellisenä päivänä.
 */
export function pvmAikaleimaksi(iso: string): number {
  const [v, k, p] = iso.split('-').map(Number);
  return new Date(v, k - 1, p).getTime();
}
