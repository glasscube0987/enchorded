/**
 * Melodiarivin logiikka: nuottilista → ABC-merkintä piirtoa varten.
 *
 * Melodia tallennetaan sävelkorkeuksina (`MelodyNote.midi`), ja kirjoitusasu
 * ratkaistaan vasta täällä laulun sävellajista. Siksi transponointi on pelkkä
 * yhteenlasku, eikä e-mollista g-molliin siirretty riffi voi jäädä
 * kirjoitetuksi ristein, kun sävellaji kirjoitetaan alennuksin.
 *
 * ABC on vain piirtäjän syöte. Kirjastoa (abcjs) ei tuoda tänne: tämä moduuli
 * on puhdas ja testataan ilman selainta, ja piirto asuu `abcRender.ts`:ssä.
 */
import { keyAccidental, parseChord, transposeChord } from './chords';
import type { Accidental, Notation } from './chords';
import type { Melody, MelodyNote } from './types';

export const METERS = ['4/4', '3/4', '2/4', '6/8'] as const;

/** Kestot kuudestoistaosina, joita yksi nuottikuva voi esittää. */
const KUVATTAVAT = [24, 16, 12, 8, 6, 4, 3, 2, 1];

/** Kirjainten luonnolliset sävelluokat, järjestyksessä C–B. */
const KIRJAIMET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
type Kirjain = (typeof KIRJAIMET)[number];
const LUONNOLLINEN: Record<Kirjain, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/* Etumerkinnän järjestykset kvinttiympyrää pitkin. */
const RISTIT: Kirjain[] = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const ALENNUKSET: Kirjain[] = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

/* Duurin sävelluokka → etumerkkien määrä (+ristit, −alennukset). */
const RISTIDUURIT: Record<number, number> = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6 };
const ALENNUSDUURIT: Record<number, number> = { 0: 0, 5: -1, 10: -2, 3: -3, 8: -4, 1: -5, 6: -6 };

/** ABC:n K:-kentän nimet rinnakkaisduurin sävelluokalle. */
const DUURIN_NIMI_RISTI = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DUURIN_NIMI_ALENNUS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const PC: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7,
  'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, Hb: 10, B: 11, H: 11, Cb: 11, Fb: 4, 'E#': 5, 'B#': 0, 'H#': 0,
};

/** Sävellajin tiedot kirjoitusasua varten. */
export interface Savellaji {
  /** Rinnakkaisduurin nimi ABC:n K:-kenttään, esim. 'Bb' (myös g-mollille). */
  abc: string;
  /** Etumerkinnän muutos kirjaimittain: −1, 0 tai +1. */
  etumerkit: Record<Kirjain, number>;
  /** Mollin sävelluokka, jos sävellaji on molli (johtosävelen nostoa varten). */
  molli?: number;
  /** Kumpaan suuntaan vieraat sävelet kirjoitetaan. */
  suunta: 'sharp' | 'flat';
}

/**
 * Lukee laulun vapaamuotoisen sävellajimerkinnän. Tunnistamaton merkintä on
 * C-duuri: melodia piirtyy silloin ilman etumerkintää eikä katoa.
 */
export function savellaji(songKey: string): Savellaji {
  const parsed = parseChord(songKey);
  const pohja = parsed ? PC[parsed.root] : undefined;
  const molli = parsed ? /^m(?!aj)/.test(parsed.quality) : false;
  const duuri = pohja === undefined ? 0 : (pohja + (molli ? 3 : 0)) % 12;
  const suunta = keyAccidental(songKey) ?? 'sharp';
  const maara = (suunta === 'flat' ? ALENNUSDUURIT : RISTIDUURIT)[duuri] ?? 0;
  const etumerkit: Record<Kirjain, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (maara > 0) for (const k of RISTIT.slice(0, maara)) etumerkit[k] = 1;
  if (maara < 0) for (const k of ALENNUKSET.slice(0, -maara)) etumerkit[k] = -1;
  return {
    abc: (suunta === 'flat' ? DUURIN_NIMI_ALENNUS : DUURIN_NIMI_RISTI)[duuri],
    etumerkit,
    molli: molli && pohja !== undefined ? pohja : undefined,
    suunta,
  };
}

/** Kirjoitettu sävel: kirjain, muunnos (−1/0/+1) ja oktaavi (keski-C:n oktaavi on 4). */
export interface Kirjoitus {
  kirjain: Kirjain;
  muunnos: number;
  oktaavi: number;
}

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/**
 * Sävelkorkeuden kirjoitusasu sävellajissa.
 *
 * Järjestys: asteikon sävel sellaisenaan; mollin johtosävel nostettuna (a-mollin
 * gis eikä as); luonnollinen kirjain jos mahdollista (F-duurin h kirjoitetaan
 * h:na eikä ces:nä); muuten sävellajin suunta – ristit ristisävellajeissa,
 * alennukset alennussävellajeissa.
 */
export function kirjoita(midi: number, laji: Savellaji): Kirjoitus {
  const pc = mod12(midi);
  const ehdokkaat = KIRJAIMET.flatMap((kirjain) => {
    const ero = mod12(pc - LUONNOLLINEN[kirjain]);
    const muunnos = ero === 0 ? 0 : ero === 1 ? 1 : ero === 11 ? -1 : null;
    return muunnos === null ? [] : [{ kirjain, muunnos }];
  });
  const valittu =
    ehdokkaat.find((e) => e.muunnos === laji.etumerkit[e.kirjain]) ??
    (laji.molli !== undefined && pc === mod12(laji.molli - 1)
      ? ehdokkaat.find((e) => e.muunnos > laji.etumerkit[e.kirjain])
      : undefined) ??
    ehdokkaat.find((e) => e.muunnos === 0) ??
    ehdokkaat.find((e) => e.muunnos === (laji.suunta === 'flat' ? -1 : 1)) ??
    ehdokkaat[0];
  const oktaavi = Math.floor((midi - valittu.muunnos) / 12) - 1;
  return { ...valittu, oktaavi };
}

/** Tahdin pituus kuudestoistaosina. */
export function tahdinPituus(meter: string): number {
  const m = /^(\d+)\/(\d+)$/.exec(meter);
  if (!m) return 16;
  const [osoittaja, nimittaja] = [Number(m[1]), Number(m[2])];
  if (!osoittaja || ![1, 2, 4, 8, 16].includes(nimittaja)) return 16;
  return (osoittaja * 16) / nimittaja;
}

/** Iskun pituus palkitusta varten: 6/8:ssa pisteellinen neljäsosa. */
function iskunPituus(meter: string): number {
  return meter === '6/8' ? 6 : 4;
}

/** Pilkkoo keston nuottikuviksi, suurin ensin: 5 → 4 + 1. */
export function kuviksi(pituus: number): number[] {
  const osat: number[] = [];
  let jaljella = pituus;
  while (jaljella > 0) {
    const osa = KUVATTAVAT.find((k) => k <= jaljella) ?? 1;
    osat.push(osa);
    jaljella -= osa;
  }
  return osat;
}

/** Yksi piirrettävä nuottikuva: nuotin pala tahdin sisällä. */
interface Pala {
  nuotti: number;
  midi: number | null;
  pituus: number;
  /** Sidos seuraavaan palaan (sama nuotti jatkuu). */
  sidos: boolean;
  /** Alkukohta tahdissa. */
  kohta: number;
  /** Nuotin ensimmäinen pala: sointumerkki kirjoitetaan vain sen ylle. */
  ensimmainen: boolean;
}

interface Tahti {
  palat: Pala[];
  alkaaKertaus: boolean;
  paattyyKertaus: boolean;
}

/**
 * Jakaa nuotit tahteihin. Tahdin ylittävä nuotti katkaistaan ja sidotaan;
 * kohotahti on ensimmäinen, lyhyempi tahti.
 */
export function tahdit(m: Melody): Tahti[] {
  const tayttahti = tahdinPituus(m.meter);
  const kohotahti = m.pickup && m.pickup > 0 && m.pickup < tayttahti ? m.pickup : 0;
  const tulos: Tahti[] = [];
  let nykyinen: Tahti = { palat: [], alkaaKertaus: false, paattyyKertaus: false };
  let kohta = 0;
  let pituus = kohotahti || tayttahti;

  const vaihda = () => {
    tulos.push(nykyinen);
    nykyinen = { palat: [], alkaaKertaus: false, paattyyKertaus: false };
    kohta = 0;
    pituus = tayttahti;
  };

  m.notes.forEach((nuotti, indeksi) => {
    if (nuotti.repeat === 'start' || nuotti.repeat === 'both') {
      // Avaus kuuluu sen tahdin alkuun jossa nuotti alkaa.
      if (kohta === pituus) vaihda();
      nykyinen.alkaaKertaus = true;
    }
    let jaljella = Math.max(1, Math.round(nuotti.len));
    let ensimmainen = true;
    while (jaljella > 0) {
      if (kohta === pituus) vaihda();
      const mahtuu = Math.min(jaljella, pituus - kohta);
      const kuvat = kuviksi(mahtuu);
      kuvat.forEach((kuva, i) => {
        const viimeinen = i === kuvat.length - 1 && mahtuu === jaljella;
        nykyinen.palat.push({
          nuotti: indeksi,
          midi: nuotti.midi,
          pituus: kuva,
          sidos: nuotti.midi !== null && !viimeinen,
          kohta,
          ensimmainen,
        });
        ensimmainen = false;
        kohta += kuva;
      });
      jaljella -= mahtuu;
    }
    if (nuotti.repeat === 'end' || nuotti.repeat === 'both') nykyinen.paattyyKertaus = true;
  });
  if (nykyinen.palat.length > 0 || tulos.length === 0) tulos.push(nykyinen);
  return tulos;
}

function abcKorkeus(k: Kirjoitus): string {
  if (k.oktaavi >= 5) return k.kirjain.toLowerCase() + "'".repeat(k.oktaavi - 5);
  return k.kirjain + ','.repeat(Math.max(0, 4 - k.oktaavi));
}

function abcPituus(pituus: number): string {
  return pituus === 1 ? '' : String(pituus);
}

export interface AbcOptions {
  /** Montako täyttä tahtia riville; loput rivittyvät. */
  barsPerLine?: number;
}

/**
 * Yksi piirrettävä nuottikuva järjestyksessä: ABC-tekstin merkkiväli ja
 * nuotti, jolle se kuuluu. Tahdin yli sidottu nuotti on useampi kuva.
 */
export interface AbcSpan {
  start: number;
  end: number;
  nuotti: number;
}

/**
 * Melodia ABC-merkinnäksi laulun sävellajissa.
 *
 * Etumerkki kirjoitetaan vain kun se poikkeaa etumerkinnästä tai saman tahdin
 * aiemmasta merkistä samalla korkeudella – kuten paperilla. `spans` on yksi
 * alkio per piirretty nuottikuva samassa järjestyksessä kuin kirjasto ne
 * piirtää, jotta viivastolla napautettu kuva löytää nuottinsa.
 */
export function melodyToAbc(
  m: Melody,
  songKey: string,
  opts: AbcOptions = {},
): { abc: string; spans: AbcSpan[] } {
  const laji = savellaji(songKey);
  const meter = (METERS as readonly string[]).includes(m.meter) ? m.meter : '4/4';
  const otsikko = `X:1\nM:${meter}\nL:1/16\nK:${laji.abc}\n`;
  const kaikki = tahdit({ ...m, meter });
  const isku = iskunPituus(meter);
  const kohotahti = Boolean(m.pickup && m.pickup > 0 && m.pickup < tahdinPituus(meter));
  const rivilla = Math.max(1, opts.barsPerLine ?? 4);

  let runko = '';
  const spans: AbcSpan[] = [];

  if (m.notes.length === 0) {
    // Tyhjä viivasto avaimineen: melodian paikka näkyy ennen ensimmäistä nuottia.
    runko = `x${tahdinPituus(meter)} |`;
    return { abc: otsikko + runko + '\n', spans };
  }

  kaikki.forEach((tahti, t) => {
    if (t === 0 && tahti.alkaaKertaus) runko += '|: ';
    const merkit = new Map<string, number>();
    let edellinen: Pala | null = null;
    for (const pala of tahti.palat) {
      // Palkitus: kahdeksasosat ja lyhyemmät samassa iskussa kiinni toisiinsa.
      const palkitaan =
        edellinen !== null &&
        edellinen.midi !== null &&
        pala.midi !== null &&
        edellinen.pituus < 4 &&
        pala.pituus < 4 &&
        Math.floor(edellinen.kohta / isku) === Math.floor(pala.kohta / isku);
      if (edellinen !== null && !palkitaan) runko += ' ';
      const alku = otsikko.length + runko.length;
      // Sointumerkki nuotin ensimmäisen palan ylle; lainausmerkki päättäisi sen kesken.
      const sointu = pala.ensimmainen ? m.notes[pala.nuotti]?.chord?.replace(/"/g, '').trim() : '';
      if (sointu) runko += `"${sointu}"`;
      if (pala.midi === null) {
        runko += 'z' + abcPituus(pala.pituus);
      } else {
        const k = kirjoita(pala.midi, laji);
        const avain = `${k.kirjain}${k.oktaavi}`;
        const voimassa = merkit.get(avain) ?? laji.etumerkit[k.kirjain];
        let etumerkki = '';
        if (k.muunnos !== voimassa) {
          etumerkki = k.muunnos === 1 ? '^' : k.muunnos === -1 ? '_' : '=';
          merkit.set(avain, k.muunnos);
        }
        runko += etumerkki + abcKorkeus(k) + abcPituus(pala.pituus) + (pala.sidos ? '-' : '');
      }
      spans.push({ start: alku, end: otsikko.length + runko.length, nuotti: pala.nuotti });
      edellinen = pala;
    }

    const seuraava = kaikki[t + 1];
    const loppuu = tahti.paattyyKertaus;
    const alkaa = seuraava?.alkaaKertaus ?? false;
    // Rivinvaihto joka n:nnen täyden tahdin jälkeen; kohotahti ei ole täysi.
    // Avaava kertausmerkki siirtyy rivinvaihdossa seuraavan rivin alkuun.
    const taysia = t + 1 - (kohotahti ? 1 : 0);
    const katko = Boolean(seuraava) && taysia > 0 && taysia % rivilla === 0;
    const vali = katko ? '\n' : seuraava ? ' ' : '';
    if (loppuu && alkaa) runko += katko ? ' :|\n|: ' : ' :|: ';
    else if (alkaa) runko += katko ? ' |\n|: ' : ' |: ';
    else runko += (loppuu ? ' :|' : ' |') + vali;
  });

  return { abc: otsikko + runko + '\n', spans };
}

/** Sävelnimi tekstinä (varapiirto ja ruudunlukija). */
export function savelNimi(midi: number, songKey: string, notation: Notation = 'B'): string {
  const k = kirjoita(midi, savellaji(songKey));
  const kirjain = k.kirjain === 'B' && k.muunnos === 0 && notation === 'H' ? 'H' : k.kirjain;
  return kirjain + (k.muunnos === 1 ? '#' : k.muunnos === -1 ? 'b' : '');
}

/**
 * Melodia sävelniminä, tahdit pystyviivoin: «A C E A | G E D C».
 *
 * Varapiirto silloin kun nuottikirjasto ei lataudu – esimerkiksi lavalla ilman
 * verkkoa, jos kirjastoa ei ole vielä kertaakaan haettu. Huonompi kuin
 * nuottikuva, mutta parempi kuin tyhjä rivi kesken keikan.
 */
export function melodyText(m: Melody, songKey: string, notation: Notation = 'B'): string {
  return tahdit(m)
    .map((tahti) =>
      tahti.palat
        .filter((pala, i, palat) => i === 0 || palat[i - 1].nuotti !== pala.nuotti || !palat[i - 1].sidos)
        .map((pala) => {
          const nimi = pala.midi === null ? '–' : savelNimi(pala.midi, songKey, notation);
          const sointu = pala.ensimmainen ? m.notes[pala.nuotti]?.chord : undefined;
          return sointu ? `[${sointu}]${nimi}` : nimi;
        })
        .join(' '),
    )
    .join(' | ');
}

/*
 * Yhden tahdin leveys piirrossa em-yksiköissä. Nuottikuva skaalautuu rivin
 * fonttikoon mukana (`abcRender.ts`), joten live-tilan rivitys voi laskea
 * tahtien määrän samoista merkkisarakkeista kuin tekstirivit.
 */
export const TAHTI_EM = 7;
/** Avain, etumerkintä ja tahtiosoitus vievät rivin alussa tilaa. */
export const ALKU_EM = 3;

/** Montako tahtia mahtuu live-tilan riville, kun rivillä on `cols` merkkiä (0,6 em). */
export function melodyBarsPerLine(cols: number): number {
  if (!Number.isFinite(cols)) return 4;
  return Math.max(1, Math.min(4, Math.floor((cols * 0.6 - ALKU_EM) / TAHTI_EM)));
}

/* --- Muokkaus: puhtaita funktioita, kuten songOps. --- */

/**
 * Transponoi melodian: korkeudet siirtyvät, ja soinnut kulkevat saman
 * `transposeChord`in kautta kuin laulun muutkin soinnut (`prefer`,
 * merkintätapa). Ilman siirtoa ja etumerkkitoivetta melodia palautuu sellaisenaan.
 */
export function transposeMelody(
  m: Melody,
  semitones: number,
  prefer?: Accidental,
  notation: Notation = 'B',
): Melody {
  if (!semitones && !prefer) return m;
  return {
    ...m,
    notes: m.notes.map((n) => {
      const midi = n.midi === null ? null : Math.max(0, Math.min(127, n.midi + semitones));
      return n.chord !== undefined
        ? { ...n, midi, chord: transposeChord(n.chord, semitones, prefer, notation) }
        : { ...n, midi };
    }),
  };
}

/** Melodian soinnut esiintymisjärjestyksessä (laulun sointujen pikavalinnat). */
export function melodyChords(m: Melody): string[] {
  return m.notes.flatMap((n) => (n.chord ? [n.chord] : []));
}

export function insertNote(m: Melody, at: number, note: MelodyNote): Melody {
  const notes = [...m.notes];
  notes.splice(Math.max(0, Math.min(at, notes.length)), 0, note);
  return { ...m, notes };
}

export function replaceNote(m: Melody, at: number, patch: Partial<MelodyNote>): Melody {
  if (at < 0 || at >= m.notes.length) return m;
  return { ...m, notes: m.notes.map((n, i) => (i === at ? { ...n, ...patch } : n)) };
}

export function removeNote(m: Melody, at: number): Melody {
  if (at < 0 || at >= m.notes.length) return m;
  return { ...m, notes: m.notes.filter((_, i) => i !== at) };
}

/** Kertausmerkin vaihto nuotille: sama merkki uudelleen poistaa sen. */
export function toggleRepeat(m: Melody, at: number, mark: 'start' | 'end'): Melody {
  const nuotti = m.notes[at];
  if (!nuotti) return m;
  const alku = nuotti.repeat === 'start' || nuotti.repeat === 'both';
  const loppu = nuotti.repeat === 'end' || nuotti.repeat === 'both';
  const uusiAlku = mark === 'start' ? !alku : alku;
  const uusiLoppu = mark === 'end' ? !loppu : loppu;
  const repeat = uusiAlku && uusiLoppu ? 'both' : uusiAlku ? 'start' : uusiLoppu ? 'end' : undefined;
  const { repeat: _vanha, ...muut } = nuotti;
  const uusi: MelodyNote = repeat ? { ...muut, repeat } : muut;
  return { ...m, notes: m.notes.map((n, i) => (i === at ? uusi : n)) };
}

/** Uuden melodiarivin melodia: tyhjä, laulun tahtilajissa jos se on tuettu. */
export function newMelody(songMeter?: string): Melody {
  const meter = songMeter && (METERS as readonly string[]).includes(songMeter) ? songMeter : '4/4';
  return { meter, notes: [] };
}

/** Onko arvo kelvollinen melodia (leikepöytä, tuonti). */
export function isMelody(value: unknown): value is Melody {
  if (!value || typeof value !== 'object') return false;
  const m = value as Melody;
  return (
    typeof m.meter === 'string' &&
    Array.isArray(m.notes) &&
    m.notes.every(
      (n) =>
        n &&
        typeof n === 'object' &&
        (n.midi === null || typeof n.midi === 'number') &&
        typeof n.len === 'number' &&
        n.len > 0 &&
        (n.chord === undefined || typeof n.chord === 'string'),
    )
  );
}
