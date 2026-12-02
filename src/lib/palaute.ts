/**
 * Palaute sähköpostilla: `mailto:`-linkki, jossa aihe ja taustatiedot ovat
 * valmiina. Sähköposti siksi, että beta-käyttäjällä se on jo puhelimessa, eikä
 * sovellus tarvitse palvelinta eikä lähetä mitään itse – käyttäjä näkee viestin
 * ennen lähettämistä.
 *
 * Taustatiedoiksi vain se millä vian voi paikantaa: versio, laite, näyttö,
 * kieli ja asennustapa. Ei sanoituksia, laulujen nimiä eikä ääntä.
 */
import { onAsennettu } from './asennus';
import { deviceKind } from './sync/device';
import { KANAVA } from './nimiavaruus';
import { COMMIT, VERSIO } from './versio';

/**
 * Osoite johon palaute menee. Tyhjänä palautepainike on piilossa kaikkialla;
 * osoite on yhdessä paikassa, jotta sen asettaminen on yhden rivin muutos.
 */
export const PALAUTE_OSOITE = '';

export interface Tausta {
  versio: string;
  commit: string;
  kanava: 'prod' | 'beta';
  laite: string;
  /** Näkymän koko CSS-pikseleinä, esim. «393×852». */
  naytto: string;
  kieli: string;
  asennettu: boolean;
  /** Kaatumisnäkymästä: virheen teksti. */
  virhe?: string;
}

/** Virheviestistä vain alku: pitkä pino ei mahdu linkkiin eikä auta lukijaa. */
const VIRHE_ENINTAAN = 300;

/** Linkin teksti ilman selainta, jotta sen voi testata. */
export function palauteLinkki(osoite: string, aihe: string, johdanto: string, tausta: Tausta): string {
  const tunniste = [tausta.commit, tausta.kanava === 'beta' ? 'beta' : ''].filter(Boolean).join(' ');
  const rivit = [
    `Enchorded ${tausta.versio}${tunniste ? ` (${tunniste})` : ''}`,
    `${tausta.laite} · ${tausta.naytto} · ${tausta.asennettu ? 'app' : 'browser'} · ${tausta.kieli}`,
  ];
  if (tausta.virhe) rivit.push(tausta.virhe.slice(0, VIRHE_ENINTAAN));
  /* Rivinvaihto CRLF:nä, kuten mailto-määrittely (RFC 6068) vaatii; tyhjät
     rivit jättävät tilaa kirjoittaa ennen taustatietoja. */
  const runko = [johdanto, '', '', '', '—', ...rivit].join('\r\n');
  return `mailto:${osoite}?subject=${encodeURIComponent(aihe)}&body=${encodeURIComponent(runko)}`;
}

/** Tämän laitteen taustatiedot. */
export function tamaTausta(kieli: string, virhe?: string): Tausta {
  return {
    versio: VERSIO,
    commit: COMMIT,
    kanava: KANAVA,
    laite: deviceKind(navigator.userAgent),
    naytto: `${window.innerWidth}×${window.innerHeight}`,
    kieli,
    asennettu: onAsennettu(),
    ...(virhe ? { virhe } : {}),
  };
}
