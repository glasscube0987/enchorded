/**
 * Raahauksen laskenta: mihin kohtaan rivi putoaa ja paljonko lista vierii.
 *
 * Puhtaita funktioita, jotta raja-arvot voidaan testata ilman selainta –
 * samoin kuin liu'utuksen kynnykset (`swipe.ts`).
 */

/**
 * Pudotuskohta näytön järjestyksessä: montako muuta riviä jää raahattavan
 * rivin keskikohdan yläpuolelle. Rivien keskikohdat ovat raahauksen alkuhetken
 * mukaiset, joten väistävät rivit eivät muuta laskentaa kesken eleen.
 */
export function kohdeIndeksi(keskikohta: number, keskikohdat: number[], lahto: number): number {
  return keskikohdat.filter((y, i) => i !== lahto && y < keskikohta).length;
}

/** Kuinka lähellä ruudun reunaa lista alkaa vieriä, pikseleinä. */
export const REUNAKAISTA = 72;
/** Suurin vieritys yhtä ruudunpäivitystä kohti, pikseleinä. */
export const VIERITYS_MAKSIMI = 16;

/**
 * Vieritys ruudunpäivitystä kohti, kun sormi on reunan lähellä: negatiivinen
 * ylös, positiivinen alas. Nopeus kasvaa reunaa kohti, jotta lyhyt siirto
 * pysyy hallittuna ja pitkän setin toiseen päähän pääsee nopeasti.
 */
export function reunavieritys(y: number, yla: number, ala: number): number {
  if (y < yla + REUNAKAISTA) {
    const osuus = Math.min(1, (yla + REUNAKAISTA - y) / REUNAKAISTA);
    return -Math.round(VIERITYS_MAKSIMI * osuus);
  }
  if (y > ala - REUNAKAISTA) {
    const osuus = Math.min(1, (y - (ala - REUNAKAISTA)) / REUNAKAISTA);
    return Math.round(VIERITYS_MAKSIMI * osuus);
  }
  return 0;
}

/**
 * Kuinka paljon rivi `i` väistää, kun rivi `lahto` on raahattu kohtaan
 * `kohde`: väliin jäävät rivit siirtyvät raahattavan rivin korkeuden verran.
 */
export function vaisto(i: number, lahto: number, kohde: number, korkeus: number): number {
  if (i === lahto) return 0;
  if (lahto < kohde && i > lahto && i <= kohde) return -korkeus;
  if (kohde < lahto && i >= kohde && i < lahto) return korkeus;
  return 0;
}
