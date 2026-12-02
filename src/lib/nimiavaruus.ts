/**
 * Tallennuksen nimiavaruus: kannan nimi ja localStorage-avaimet.
 *
 * Testiosoite (`/sanoittaja/beta/`) on selaimelle sama alkuperä kuin oikea
 * sovellus – kaikki github.io-osoitteet ovat – joten ilman omaa nimiavaruutta
 * beta lukisi ja kirjoittaisi oikeaa kirjastoa, ja uudempi kantaversio
 * päivittäisi sen pysyvästi. Beta-build saa siksi omat nimensä.
 *
 * **Oikean sovelluksen nimet eivät muutu** (CLAUDE.md: «Nimi vaihtui,
 * tallennus ei»): kannan tai avaimen nimen vaihto hävittäisi laitteelta
 * kirjaston ja asetukset. `nimiavaruus.test.ts` vartioi jokaista avainta.
 */

declare const __KANAVA__: string | undefined;

/** Julkaisukanava: build-aikainen (`vite build --mode beta`). Testeissä prod. */
export const KANAVA: 'prod' | 'beta' =
  typeof __KANAVA__ !== 'undefined' && __KANAVA__ === 'beta' ? 'beta' : 'prod';

const ETULIITE = KANAVA === 'beta' ? 'sanoittaja-beta' : 'sanoittaja';

/** IndexedDB-kannan nimi. */
export const KANNAN_NIMI = ETULIITE;

/** localStorage- ja sessionStorage-avain: `sanoittaja.<nimi>`. */
export function avain(nimi: string): string {
  return `${ETULIITE}.${nimi}`;
}
