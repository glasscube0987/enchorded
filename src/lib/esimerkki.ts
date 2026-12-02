/**
 * Esimerkkilaulu tyhjään kirjastoon.
 *
 * Uusi käyttäjä näkee tyhjän listan eikä tiedä mitä lehdellä voi olla.
 * Esimerkki näyttää sen kerralla: intro sointurivinä kertausmerkkeineen,
 * säkeistö jonka soinnut osuvat myös keskelle sanaa, ja kertosäe. Laulu ja
 * sanat ovat sovelluksen omia.
 *
 * Lisätään vain pyydettäessä, ei automaattisesti: palautuksen jälkeen
 * kirjastoon ilmestynyt vieras laulu olisi roskaa. Tagi kertoo mistä laulu
 * tuli, jotta sen tunnistaa ja voi poistaa.
 */
import type { Lang } from './i18n';
import { newSong, uid, type LyricLine, type Song } from './types';

/**
 * Sointu sanan kohdalle: `[sointu, sana, siirtymä]`. Siirtymä vie soinnun
 * sanan sisään, kuten kun sointu vaihtuu kesken pitkän tavun.
 */
type Kohta = [symboli: string, sana: string, siirtyma?: number];

function rivi(text: string, kohdat: Kohta[], section?: LyricLine['section']): LyricLine {
  let alku = 0;
  const chords = kohdat.map(([symbol, sana, siirtyma = 0]) => {
    const i = text.indexOf(sana, alku);
    if (i < 0) throw new Error(`esimerkki: «${sana}» puuttuu riviltä «${text}»`);
    alku = i + sana.length;
    return { id: uid(), pos: i + siirtyma, symbol };
  });
  return { id: uid(), text, chords, ...(section ? { section } : {}) };
}

interface Sanat {
  nimi: string;
  tagi: string;
  sakeisto: [string, Kohta[]][];
  kertosae: [string, Kohta[]][];
}

const SANAT: Record<Lang, Sanat> = {
  fi: {
    nimi: 'Rantatie',
    tagi: 'esimerkki',
    sakeisto: [
      ['Kävelin rantatietä kun valot syttyivät', [['Am', 'Kävelin'], ['F', 'rantatietä'], ['C', 'valot'], ['G', 'syttyivät', 3]]],
      ['tuuli kantoi laulun yli veden', [['Am', 'tuuli'], ['F', 'laulun'], ['G', 'veden']]],
    ],
    kertosae: [
      ['Laula vielä, laula hiljaa', [['C', 'Laula'], ['G', 'laula']]],
      ['ilta kantaa meidät kotiin', [['Am', 'ilta'], ['F', 'meidät'], ['G', 'kotiin', 2]]],
    ],
  },
  en: {
    nimi: 'Shore Road',
    tagi: 'example',
    sakeisto: [
      ['I walked along the shore road as the lights came on', [['Am', 'walked'], ['F', 'shore'], ['C', 'lights'], ['G', 'on']]],
      ['the wind carried a song across the water', [['Am', 'wind'], ['F', 'song'], ['G', 'water', 2]]],
    ],
    kertosae: [
      ['Sing it once more, sing it softly', [['C', 'Sing'], ['G', 'softly', 4]]],
      ['the evening carries us home', [['Am', 'evening'], ['F', 'carries'], ['G', 'home']]],
    ],
  },
};

export function esimerkkiLaulu(lang: Lang): Song {
  const s = SANAT[lang];
  const intro: LyricLine = {
    id: uid(),
    text: '',
    chords: [],
    section: { kind: 'intro' },
    bars: ['Am', 'F', 'C', 'G'],
    repeats: [{ start: true }, {}, {}, { end: true }],
  };
  const osio = (rivit: [string, Kohta[]][], kind: 'verse' | 'chorus') =>
    rivit.map(([text, kohdat], i) => rivi(text, kohdat, i === 0 ? { kind } : undefined));
  return {
    ...newSong(s.nimi),
    songKey: 'Am',
    meter: '4/4',
    tags: [s.tagi],
    lines: [intro, ...osio(s.sakeisto, 'verse'), ...osio(s.kertosae, 'chorus')],
  };
}
