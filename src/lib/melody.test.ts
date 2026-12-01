import { describe, expect, it } from 'vitest';
import abcjs from 'abcjs';
import {
  insertNote,
  kirjoita,
  melodyBarsPerLine,
  melodyText,
  melodyToAbc,
  removeNote,
  savellaji,
  savelNimi,
  toggleRepeat,
  transposeMelody,
} from './melody';
import type { Melody, MelodyNote } from './types';

const n = (midi: number | null, len = 4, repeat?: MelodyNote['repeat']): MelodyNote =>
  repeat ? { midi, len, repeat } : { midi, len };
const melodia = (notes: MelodyNote[], muut: Partial<Melody> = {}): Melody => ({
  meter: '4/4',
  notes,
  ...muut,
});

/**
 * Kirjaston oma tulkinta: mitä sävelkorkeuksia ja kestoja (kuudestoistaosina)
 * piirretty merkintä todella tarkoittaa. Sidotut palat yhdistyvät yhdeksi
 * säveleksi kuten soitettaessa. Tämä on testien oraakkeli – merkkijonon
 * vertaaminen kertoisi vain, että koodi tekee mitä se tekee.
 */
function tulkinta(abc: string): { midi: number; len: number }[] {
  const [tune] = abcjs.parseOnly(abc);
  const warnings = (tune as unknown as { warnings?: string[] }).warnings;
  expect(warnings ?? []).toEqual([]);
  const audio = (tune as unknown as { setUpAudio: (o: object) => { tracks: { cmd: string; pitch: number; duration: number }[][] } }).setUpAudio({});
  return audio.tracks[0]
    .filter((e) => e.cmd === 'note')
    .map((e) => ({ midi: e.pitch, len: Math.round(e.duration * 16) }));
}

const soivat = (m: Melody) =>
  m.notes.filter((x) => x.midi !== null).map((x) => ({ midi: x.midi as number, len: x.len }));

describe('sävellaji', () => {
  it('molli luetaan rinnakkaisduurinsa etumerkinnällä', () => {
    expect(savellaji('Am').abc).toBe('C');
    expect(savellaji('Gm').abc).toBe('Bb');
    expect(savellaji('F#m').abc).toBe('A');
    expect(savellaji('Bb').etumerkit).toMatchObject({ B: -1, E: -1, A: 0 });
    expect(savellaji('D').etumerkit).toMatchObject({ F: 1, C: 1, G: 0 });
  });

  it('H on sama sävel kuin B ja tunnistamaton merkintä on C', () => {
    expect(savellaji('H').abc).toBe('B');
    expect(savellaji('Hm').abc).toBe('D');
    expect(savellaji('').abc).toBe('C');
    expect(savellaji('jotain').abc).toBe('C');
  });
});

describe('kirjoitusasu', () => {
  it('asteikon sävel kirjoitetaan etumerkinnän mukaan', () => {
    // B♭-duurin 70 on b eikä ais.
    expect(kirjoita(70, savellaji('Bb'))).toEqual({ kirjain: 'B', muunnos: -1, oktaavi: 4 });
    // D-duurin 66 on fis.
    expect(kirjoita(66, savellaji('D'))).toEqual({ kirjain: 'F', muunnos: 1, oktaavi: 4 });
  });

  it('mollin johtosävel nostetaan myös alennussävellajissa', () => {
    // d-molli (F-duurin etumerkintä): johtosävel on cis eikä des.
    expect(kirjoita(61, savellaji('Dm'))).toMatchObject({ kirjain: 'C', muunnos: 1 });
    // a-molli: gis.
    expect(kirjoita(68, savellaji('Am'))).toMatchObject({ kirjain: 'G', muunnos: 1 });
  });

  it('vieras sävel kirjoitetaan luonnollisena jos voi, muuten sävellajin suuntaan', () => {
    // F-duurissa h on h (palautusmerkki), ei ces.
    expect(kirjoita(71, savellaji('F'))).toMatchObject({ kirjain: 'B', muunnos: 0 });
    // Es-duurissa 66 on ges, G-duurissa 70 on ais.
    expect(kirjoita(66, savellaji('Eb'))).toMatchObject({ kirjain: 'G', muunnos: -1 });
    expect(kirjoita(70, savellaji('G'))).toMatchObject({ kirjain: 'A', muunnos: 1 });
  });

  it('oktaavi lasketaan kirjaimesta eikä sävelkorkeudesta', () => {
    // Ges-duurin 59 kirjoitetaan ces:ksi, ja ces4 on oktaavissa 4.
    expect(kirjoita(59, savellaji('Gb'))).toEqual({ kirjain: 'C', muunnos: -1, oktaavi: 4 });
  });
});

describe('ABC kirjaston tulkitsemana', () => {
  const riffi = melodia([n(57, 2), n(60, 2), n(64, 2), n(69, 2), n(67, 4), n(66, 4), n(64, 8), n(null, 8)]);

  it.each(['C', 'Am', 'F', 'Dm', 'D', 'Bb', 'Gm', 'F#m', 'Eb', 'E', 'Ab', 'H', 'Db', 'Gb'])(
    'sävelet säilyvät sävellajissa %s',
    (key) => {
      const { abc } = melodyToAbc(riffi, key);
      expect(tulkinta(abc)).toEqual(soivat(riffi));
    },
  );

  it('etumerkki palautuu seuraavassa tahdissa', () => {
    // C-duurissa fis tahdissa 1 ja f tahdissa 2: jälkimmäinen ei saa periä ristiä.
    const m = melodia([n(66, 16), n(65, 16)]);
    expect(tulkinta(melodyToAbc(m, 'C').abc)).toEqual(soivat(m));
  });

  it('saman tahdin etumerkki pätee ja kumotaan palautusmerkillä', () => {
    const m = melodia([n(66), n(66), n(65), n(66)]);
    const { abc } = melodyToAbc(m, 'C');
    expect(tulkinta(abc)).toEqual(soivat(m));
    // Toista fis:iä ei merkitä uudelleen.
    expect(abc).toContain('^F4 F4 =F4 ^F4');
  });

  it('tahdin ylittävä nuotti katkeaa sidokseksi ja soi yhtenä', () => {
    const m = melodia([n(60, 12), n(62, 8), n(64, 12)]);
    const { abc } = melodyToAbc(m, 'C');
    expect(abc).toContain('-');
    expect(tulkinta(abc)).toEqual(soivat(m));
  });

  it('tahtiviivat tulevat tahtilajista', () => {
    const kolme = melodyToAbc(melodia([n(60), n(62), n(64), n(65), n(67), n(69)], { meter: '3/4' }), 'C');
    expect(kolme.abc).toMatch(/M:3\/4/);
    expect(kolme.abc.split('|').length - 1).toBe(2);
    const kuusi = melodyToAbc(melodia([n(60, 2), n(62, 2), n(64, 2), n(65, 2), n(67, 2), n(69, 2)], { meter: '6/8' }), 'C');
    // 6/8 palkitaan kahteen kolmen kahdeksasosan ryhmään.
    expect(kuusi.abc).toContain('C2D2E2 F2G2A2');
  });

  it('kohotahti siirtää tahtiviivat', () => {
    const m = melodia([n(67), n(72, 16), n(71, 16)], { pickup: 4 });
    const { abc } = melodyToAbc(m, 'C');
    expect(abc).toMatch(/G4 \| c16 \| B16 \|/);
    expect(tulkinta(abc)).toEqual(soivat(m));
  });

  it('kertausmerkit piirtyvät nuottiensa tahteihin', () => {
    const m = melodia([n(60, 16, 'start'), n(62, 16), n(64, 16, 'end')]);
    expect(melodyToAbc(m, 'C').abc).toMatch(/\|: C16 \| D16 \| E16 :\|/);
  });

  /* Kertausmerkki kulkee nuotin mukana: kun alkuun lisätään tahti, merkki
     siirtyy musiikkinsa mukana eikä jää tahdin numeroon. */
  it('kertausmerkki seuraa nuottiaan kun alkuun lisätään nuotti', () => {
    const m = melodia([n(60, 16), n(62, 16, 'start'), n(64, 16, 'end')]);
    const lisatty = insertNote(m, 0, n(59, 16));
    expect(melodyToAbc(lisatty, 'C').abc).toMatch(/B,16 \| C16 \|: D16 \| E16 :\|/);
  });

  it('tauot ja palkitus', () => {
    const m = melodia([n(60, 2), n(62, 2), n(null, 2), n(64, 2), n(65, 8)]);
    expect(melodyToAbc(m, 'C').abc).toContain('C2D2 z2 E2 F8');
  });

  it('rivitys tahdeittain', () => {
    const m = melodia([n(60, 16), n(62, 16), n(64, 16), n(65, 16)]);
    const { abc } = melodyToAbc(m, 'C', { barsPerLine: 2 });
    expect(abc.trim().split('\n').slice(4)).toHaveLength(2);
    expect(tulkinta(abc)).toEqual(soivat(m));
  });

  it('tyhjä melodia on tyhjä viivasto ilman nuotteja', () => {
    expect(tulkinta(melodyToAbc(melodia([]), 'C').abc)).toEqual([]);
  });

  it('nuottikuvat järjestyksessä, sidottu nuotti useana kuvana', () => {
    const m = melodia([n(60), n(null, 4), n(62, 20)]);
    const { abc, spans } = melodyToAbc(m, 'C');
    // Tahdin yli sidottu D on kaksi kuvaa samalle nuotille; tauko on oma kuvansa.
    expect(spans.map((s) => s.nuotti)).toEqual([0, 1, 2, 2]);
    expect(abc.slice(spans[2].start, spans[2].end)).toBe('D8-');
    expect(abc.slice(spans[3].start, spans[3].end)).toBe('D12');
  });
});

describe('transponointi', () => {
  it('siirtää korkeudet ja jättää tauot', () => {
    const m = melodia([n(60), n(null), n(64)]);
    expect(transposeMelody(m, 3).notes.map((x) => x.midi)).toEqual([63, null, 67]);
    expect(transposeMelody(m, 0)).toBe(m);
  });

  it('kirjoitusasu seuraa uutta sävellajia', () => {
    // e-mollin riffi g-molliin: alennukset, ei ristejä.
    const m = melodia([n(64), n(66), n(67), n(71)]);
    const { abc } = melodyToAbc(transposeMelody(m, 3), 'Gm');
    expect(abc).not.toContain('^');
    expect(tulkinta(abc)).toEqual(soivat(transposeMelody(m, 3)));
  });
});

describe('teksti ja muokkaus', () => {
  it('sävelnimet merkintätavan mukaan', () => {
    expect(savelNimi(71, 'C', 'H')).toBe('H');
    expect(savelNimi(71, 'C', 'B')).toBe('B');
    expect(savelNimi(70, 'F', 'H')).toBe('Bb');
    const m = melodia([n(69), n(72), n(null), n(71, 20)]);
    expect(melodyText(m, 'Am', 'H')).toBe('A C – H | H');
  });

  it('live-tilan rivitys mahduttaa tahdit sarakkeisiin', () => {
    expect(melodyBarsPerLine(Infinity)).toBe(4);
    expect(melodyBarsPerLine(30)).toBe(2);
    expect(melodyBarsPerLine(5)).toBe(1);
  });

  it('kertausmerkin vaihto ja poisto', () => {
    let m = melodia([n(60), n(62)]);
    m = toggleRepeat(m, 0, 'start');
    m = toggleRepeat(m, 0, 'end');
    expect(m.notes[0].repeat).toBe('both');
    m = toggleRepeat(m, 0, 'start');
    expect(m.notes[0].repeat).toBe('end');
    m = toggleRepeat(m, 0, 'end');
    expect('repeat' in m.notes[0]).toBe(false);
    expect(removeNote(m, 0).notes).toEqual([n(62)]);
  });
});

describe('melodian soinnut', () => {
  /** Sointumerkit nuottikuvittain kirjaston jäsentämänä (null = ei sointua). */
  function soinnut(abc: string): (string | null)[] {
    const [tune] = abcjs.parseOnly(abc);
    const rivit = (tune as unknown as { lines: { staff: { voices: { el_type: string; chord?: { name: string }[] }[][] }[] }[] }).lines;
    return rivit.flatMap((r) =>
      r.staff[0].voices[0].filter((e) => e.el_type === 'note').map((e) => e.chord?.[0]?.name ?? null),
    );
  }

  it('sointu piirtyy nuottinsa ylle', () => {
    const m = melodia([n(69), { midi: 72, len: 4, chord: 'Am' }, n(76), n(null, 4)]);
    expect(soinnut(melodyToAbc(m, 'Am').abc)).toEqual([null, 'Am', null, null]);
  });

  /* Sointu kuuluu nuottiin eikä kohtaan, kuten tekstissä ankkuroitu sointu. */
  it('sointu seuraa nuottiaan kun eteen lisätään nuotti', () => {
    const m = melodia([n(69), { midi: 72, len: 4, chord: 'F' }]);
    const lisatty = insertNote(m, 0, n(64));
    expect(soinnut(melodyToAbc(lisatty, 'C').abc)).toEqual([null, null, 'F']);
  });

  it('tahdin yli sidotun nuotin sointu vain ensimmäisen kuvan ylle', () => {
    const m = melodia([n(60, 12), { midi: 62, len: 8, chord: 'G' }]);
    expect(soinnut(melodyToAbc(m, 'C').abc)).toEqual([null, 'G', null]);
  });

  it('tauon sointu ja lainausmerkin siivous', () => {
    const m = melodia([{ midi: null, len: 4, chord: 'N.C."' }]);
    expect(soinnut(melodyToAbc(m, 'C').abc)).toEqual(['N.C.']);
  });

  it('soinnut transponoituvat ja noudattavat merkintätapaa', () => {
    const m = melodia([{ midi: 69, len: 4, chord: 'Am' }, { midi: 67, len: 4, chord: 'G7' }]);
    expect(transposeMelody(m, 2).notes.map((x) => x.chord)).toEqual(['Bm', 'A7']);
    expect(transposeMelody(m, 1, 'flat').notes.map((x) => x.chord)).toEqual(['Bbm', 'Ab7']);
    expect(transposeMelody(m, 4, undefined, 'H').notes.map((x) => x.chord)).toEqual(['C#m', 'H7']);
    // Pelkkä kirjoitusasun vaihto ei siirrä korkeuksia.
    expect(transposeMelody(transposeMelody(m, 1), 0, 'flat').notes.map((x) => [x.midi, x.chord])).toEqual([
      [70, 'Bbm'],
      [68, 'Ab7'],
    ]);
  });

  it('varapiirto näyttää soinnut', () => {
    const m = melodia([{ midi: 69, len: 4, chord: 'Am' }, n(72)]);
    expect(melodyText(m, 'Am')).toBe('[Am]A C');
  });
});
