/**
 * Tallennuksen nimiavaruus: kannan nimi ja localStorage-avaimet.
 *
 * Testiosoite (`/enchorded/beta/`) on selaimelle sama alkuperä kuin oikea
 * sovellus – kaikki github.io-osoitteet ovat – joten ilman omaa nimiavaruutta
 * beta lukisi ja kirjoittaisi oikeaa kirjastoa, ja uudempi kantaversio
 * päivittäisi sen pysyvästi. Beta-build saa siksi omat nimensä.
 *
 * Nimet vaihtuivat kerran (`sanoittaja` → `enchorded`, joulukuu 2026), kun
 * repo ja osoite saivat sovelluksen nimen. Laitteella oleva kirjasto
 * siirretään vanhoilta nimiltä uusille kerran (`muutto.ts`), ja vanhat nimet
 * ovat tässä vain sitä varten. Nimen vaihto ilman siirtoa hävittäisi
 * laitteelta kirjaston ja asetukset; `nimiavaruus.test.ts` vartioi jokaista
 * avainta.
 */

declare const __KANAVA__: string | undefined;

/** Julkaisukanava: build-aikainen (`vite build --mode beta`). Testeissä prod. */
export const KANAVA: 'prod' | 'beta' =
  typeof __KANAVA__ !== 'undefined' && __KANAVA__ === 'beta' ? 'beta' : 'prod';

const ETULIITE = KANAVA === 'beta' ? 'enchorded-beta' : 'enchorded';

/** IndexedDB-kannan nimi. */
export const KANNAN_NIMI = ETULIITE;

/** localStorage- ja sessionStorage-avain: `enchorded.<nimi>`. */
export function avain(nimi: string): string {
  return `${ETULIITE}.${nimi}`;
}

/** Nimenvaihtoa edeltävä kanta ja avainten etuliite (vain siirtoa varten). */
export const VANHA_KANTA = KANAVA === 'beta' ? 'sanoittaja-beta' : 'sanoittaja';
export const VANHA_ETULIITE = `${VANHA_KANTA}.`;
