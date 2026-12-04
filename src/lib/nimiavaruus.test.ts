import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { avain, KANAVA, KANNAN_NIMI, VANHA_ETULIITE, VANHA_KANTA } from './nimiavaruus';

/**
 * Oikean sovelluksen tallennusnimet: laitteilla on näillä nimillä kirjasto ja
 * asetukset. Nimen vaihto ilman siirtoa hävittäisi ne ilman virheilmoitusta
 * (CLAUDE.md: «Nimi vaihtui»). Uusi avain lisätään tähän luetteloon; vanhaa
 * ei poisteta eikä muuteta. Siirto (`muutto.ts`) kopioi juuri nämä.
 */
const AVAIMET = [
  'autoBackup',
  'autoBackup.at',
  'device',
  'dropbox.clientId',
  'dropbox.expires',
  'dropbox.refresh',
  'dropbox.tokenFor',
  'dropbox.token',
  'dropbox.verifier',
  'gdrive.clientId',
  'installHint',
  'lang',
  'lastBackup',
  'libraryChanged',
  'lineClipboard',
  'live',
  'lyricSize',
  'muutto',
  'notation',
  'sort',
  'theme',
];

function lahteet(hakemisto: string): string[] {
  return readdirSync(hakemisto).flatMap((nimi) => {
    const polku = join(hakemisto, nimi);
    if (statSync(polku).isDirectory()) return lahteet(polku);
    return /\.tsx?$/.test(nimi) && !nimi.endsWith('.test.ts') ? [polku] : [];
  });
}

describe('tallennuksen nimiavaruus', () => {
  it('testit ajetaan oikean sovelluksen kanavalla', () => {
    expect(KANAVA).toBe('prod');
  });

  it('kannan nimi ja avainten muoto', () => {
    expect(KANNAN_NIMI).toBe('enchorded');
    expect(avain('theme')).toBe('enchorded.theme');
  });

  /* Laitteilla oleva kirjasto on näillä nimillä: siirto lukee niistä. */
  it('nimenvaihtoa edeltävät nimet ovat tavulleen ennallaan', () => {
    expect(VANHA_KANTA).toBe('sanoittaja');
    expect(VANHA_ETULIITE).toBe('sanoittaja.');
  });

  it('koodi käyttää vain tunnettuja avaimia, eikä yhtäkään ole poistettu', () => {
    const kaytetyt = new Set<string>();
    for (const tiedosto of lahteet(join(__dirname, '..'))) {
      for (const m of readFileSync(tiedosto, 'utf8').matchAll(/avain\('([^']+)'\)/g)) kaytetyt.add(m[1]);
    }
    expect([...kaytetyt].sort()).toEqual([...AVAIMET].sort());
  });

  it('suoria avainmerkkijonoja ei kirjoiteta ohi nimiavaruuden', () => {
    const ohi = lahteet(join(__dirname, '..')).filter(
      (tiedosto) => !tiedosto.endsWith('nimiavaruus.ts') && /'(sanoittaja|enchorded)\.[a-zA-Z]/.test(readFileSync(tiedosto, 'utf8')),
    );
    expect(ohi).toEqual([]);
  });
});
