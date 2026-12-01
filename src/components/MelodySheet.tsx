import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { highlight, renderInto } from '../lib/abcRender';
import { useT } from '../lib/i18n';
import {
  insertNote,
  melodyToAbc,
  METERS,
  removeNote,
  replaceNote,
  savelNimi,
  tahdinPituus,
  toggleRepeat,
} from '../lib/melody';
import { loadNotation } from '../lib/notation';
import type { Melody } from '../lib/types';
import Icon from './Icon';
import { useDialog } from './useDialog';

interface Props {
  melody: Melody;
  songKey: string;
  /** Laulun soinnut pikavalintoina valitun nuotin sointua varten. */
  suggestions?: string[];
  onSave: (melody: Melody) => void;
  onClose: () => void;
}

/** Peruskestot kuudestoistaosina ja niiden merkinnät. */
const KESTOT = [
  { len: 1, merkki: '1/16', nimi: 'melody.dur16' },
  { len: 2, merkki: '1/8', nimi: 'melody.dur8' },
  { len: 4, merkki: '1/4', nimi: 'melody.dur4' },
  { len: 8, merkki: '1/2', nimi: 'melody.dur2' },
  { len: 16, merkki: '1', nimi: 'melody.dur1' },
] as const;

/** Kohotahdin vaihtoehdot; vain tahtia lyhyemmät näytetään. */
const KOHOTAHDIT = [
  { len: 2, merkki: '1/8' },
  { len: 4, merkki: '1/4' },
  { len: 8, merkki: '1/2' },
  { len: 12, merkki: '3/4' },
];

/* Koskettimisto: puolitoista oktaavia C:stä F:ään. Valkoiset ja mustat
   puolisävelaskelina oktaavin alusta. */
const VALKOISET = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
const MUSTAT = [
  { askel: 1, jalkeen: 0 },
  { askel: 3, jalkeen: 1 },
  { askel: 6, jalkeen: 3 },
  { askel: 8, jalkeen: 4 },
  { askel: 10, jalkeen: 5 },
  { askel: 13, jalkeen: 7 },
  { askel: 15, jalkeen: 8 },
];

/** Koskettimiston alin C: oktaavit 2–5 (C2 = 36). */
const OKTAAVIT = [2, 3, 4, 5];

/**
 * Melodian muokkaus.
 *
 * Kosketin syöttää ja viivasto valitsee: kirjaimilla (ABC) kirjoittaminen oli
 * puhelimella kömpelöä, ja korkeuden napauttaminen viivastolta osuisi
 * millimetrien päässä toisistaan oleviin viivoihin. Ilman valintaa kosketin
 * lisää nuotin loppuun; valittuna se vaihtaa valitun korkeuden, ja kesto
 * vaihtaa valitun keston.
 */
export default function MelodySheet({ melody: alku, songKey, suggestions = [], onSave, onClose }: Props) {
  const t = useT();
  const notation = loadNotation();
  const dialogi = useRef<HTMLFormElement>(null);
  const viivasto = useRef<HTMLDivElement>(null);
  const otsikko = useId();
  useDialog(dialogi, onClose);

  const [m, setM] = useState<Melody>(alku);
  const [valittu, setValittu] = useState<number | null>(null);
  const [kesto, setKesto] = useState(4);
  const [piste, setPiste] = useState(false);
  const [oktaavi, setOktaavi] = useState(4);

  const { abc, spans } = useMemo(() => melodyToAbc(m, songKey, { barsPerLine: 2 }), [m, songKey]);

  /* Viimeisin piirros ja merkkivälit refissä: napautus tulee kirjaston
     kuuntelijasta, joka on sidottu edelliseen piirtoon. */
  const valit = useRef(spans);
  valit.current = spans;

  useEffect(() => {
    const el = viivasto.current;
    if (!el) return;
    let voimassa = true;
    renderInto(el, abc, { tab: m.tab, barsPerLine: 2 }, (kuva) => {
      /* Napautus aina valitsee eikä vaihda valintaa päälle ja pois: kirjasto
         ilmoittaa kosketuksen kahdesti (kosketus ja sen perään selaimen
         hiiritapahtumat), ja vaihto kumosi valinnan heti. Valinta puretaan
         «Lisää loppuun» -painikkeella. Kuvat ovat samassa järjestyksessä kuin
         `spans`: yksi pala per nuottikuva, sidotut palat samalle nuotille. */
      const nuotti = valit.current[kuva]?.nuotti;
      if (nuotti !== undefined) setValittu(nuotti);
    })
      .then((tune) => {
        if (!voimassa || !tune) return;
        const omat = valit.current.flatMap((s, i) => (s.nuotti === valittu ? [i] : []));
        highlight(tune, omat, 'valittu');
      })
      .catch(() => {
        if (voimassa) el.textContent = t('melody.label', { notes: '' });
      });
    return () => {
      voimassa = false;
    };
    // `t` ja `valit` eivät muuta piirrosta.
  }, [abc, m.tab, valittu]);

  useEffect(() => {
    dialogi.current?.focus({ preventScroll: true });
  }, []);

  const pituus = piste && kesto > 1 ? kesto * 1.5 : kesto;
  const valittuNuotti = valittu === null ? null : m.notes[valittu];

  function soita(midi: number | null) {
    if (valittu !== null) {
      setM((nyt) => replaceNote(nyt, valittu, { midi }));
      return;
    }
    setM((nyt) => insertNote(nyt, nyt.notes.length, { midi, len: pituus }));
  }

  function valitseKesto(len: number, pisteella: boolean) {
    setKesto(len);
    setPiste(pisteella && len > 1);
    if (valittu !== null) {
      setM((nyt) => replaceNote(nyt, valittu, { len: pisteella && len > 1 ? len * 1.5 : len }));
    }
  }

  function asetaSointu(sointu: string) {
    if (valittu === null) return;
    setM((nyt) => {
      const nuotti = nyt.notes[valittu];
      if (!nuotti) return nyt;
      const { chord: _pois, ...muut } = nuotti;
      const uusi = sointu.trim() ? { ...muut, chord: sointu.trim() } : muut;
      return { ...nyt, notes: nyt.notes.map((n, i) => (i === valittu ? uusi : n)) };
    });
  }

  function poista() {
    const kohde = valittu ?? m.notes.length - 1;
    if (kohde < 0) return;
    setM((nyt) => removeNote(nyt, kohde));
    if (valittu !== null) setValittu(m.notes.length > 1 ? Math.min(valittu, m.notes.length - 2) : null);
  }

  /* Valitun nuotin kesto näkyy kestoriviltä, jotta sen tietää ennen muutosta. */
  const naytettyPituus = valittuNuotti ? valittuNuotti.len : pituus;
  const naytettyPiste = !KESTOT.some((k) => k.len === naytettyPituus);
  const naytettyKesto = naytettyPiste ? naytettyPituus / 1.5 : naytettyPituus;

  const alkaa = valittuNuotti?.repeat === 'start' || valittuNuotti?.repeat === 'both';
  const loppuu = valittuNuotti?.repeat === 'end' || valittuNuotti?.repeat === 'both';
  const tahti = tahdinPituus(m.meter);
  const alin = oktaavi * 12 + 12;
  const nimi = (midi: number) => `${savelNimi(midi, songKey, notation)}${Math.floor(midi / 12) - 1}`;

  return (
    <div className="overlay" onClick={onClose}>
      <form
        ref={dialogi}
        role="dialog"
        aria-modal="true"
        aria-labelledby={otsikko}
        className="sheet melody-sheet"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(m);
        }}
      >
        <h2 id={otsikko}>{t('melody.title')}</h2>

        <div className="melody-edit-staff" ref={viivasto} />
        <small className="melody-hint">{t(m.notes.length ? 'melody.hint' : 'melody.empty')}</small>

        <div className="chip-row notation" role="group" aria-label={t('melody.durations')}>
          {KESTOT.map((k) => (
            <button
              type="button"
              key={k.len}
              aria-label={t(k.nimi)}
              aria-pressed={naytettyKesto === k.len}
              className={naytettyKesto === k.len ? 'primary' : ''}
              onClick={() => valitseKesto(k.len, naytettyPiste)}
            >
              {k.merkki}
            </button>
          ))}
          <button
            type="button"
            aria-label={t('melody.dot')}
            aria-pressed={naytettyPiste}
            className={naytettyPiste ? 'primary' : ''}
            disabled={naytettyKesto === 1}
            onClick={() => valitseKesto(naytettyKesto, !naytettyPiste)}
          >
            •
          </button>
        </div>

        {/* Kertausmerkit lyhyinä merkkeinä samalla rivillä: koko lauseina ne
            veivät kaksi riviä ja työnsivät koskettimiston ruudun alle. Ne ovat
            käytössä vain kun nuotti on valittu, koska merkki kuuluu nuotin tahtiin. */}
        <div className="button-row melody-actions">
          <button type="button" onClick={() => soita(null)}>
            {t('melody.rest')}
          </button>
          <button type="button" onClick={poista} disabled={m.notes.length === 0} aria-label={t('melody.delete')}>
            <Icon name="trash" size={18} />
          </button>
          <button
            type="button"
            className={`notation${alkaa ? ' primary' : ''}`}
            aria-label={t('melody.repeatStart')}
            aria-pressed={alkaa}
            disabled={valittu === null}
            onClick={() => valittu !== null && setM((nyt) => toggleRepeat(nyt, valittu, 'start'))}
          >
            |:
          </button>
          <button
            type="button"
            className={`notation${loppuu ? ' primary' : ''}`}
            aria-label={t('melody.repeatEnd')}
            aria-pressed={loppuu}
            disabled={valittu === null}
            onClick={() => valittu !== null && setM((nyt) => toggleRepeat(nyt, valittu, 'end'))}
          >
            :|
          </button>
          {valittu !== null && (
            <button type="button" onClick={() => setValittu(null)}>
              {t('melody.addAtEnd')}
            </button>
          )}
        </div>

        <div className="keyboard" role="group" aria-label={t('melody.keyboard')}>
          <div className="keyboard-octave">
            <button
              type="button"
              className="icon-button small"
              aria-label={t('melody.octaveDown')}
              disabled={oktaavi <= OKTAAVIT[0]}
              onClick={() => setOktaavi((o) => o - 1)}
            >
              <Icon name="chevronLeft" size={18} />
            </button>
            <span className="notation">
              {nimi(alin)}–{nimi(alin + 17)}
            </span>
            <button
              type="button"
              className="icon-button small"
              aria-label={t('melody.octaveUp')}
              disabled={oktaavi >= OKTAAVIT[OKTAAVIT.length - 1]}
              onClick={() => setOktaavi((o) => o + 1)}
            >
              <Icon name="chevronRight" size={18} />
            </button>
          </div>
          <div className="keys">
            {VALKOISET.map((askel) => (
              <button
                type="button"
                key={askel}
                className="key white"
                aria-label={nimi(alin + askel)}
                onClick={() => soita(alin + askel)}
              >
                <span aria-hidden>{askel % 12 === 0 ? nimi(alin + askel) : savelNimi(alin + askel, 'C', notation)}</span>
              </button>
            ))}
            {MUSTAT.map(({ askel, jalkeen }) => (
              <button
                type="button"
                key={askel}
                className="key black"
                style={{ left: `calc(${((jalkeen + 1) * 100) / VALKOISET.length}% - var(--musta) / 2)` }}
                aria-label={nimi(alin + askel)}
                onClick={() => soita(alin + askel)}
              />
            ))}
          </div>
        </div>

        {/* Sointu valitulle nuotille: se kuuluu nuottiin ja pysyy siinä, vaikka
            eteen lisättäisiin nuotteja. Rivi on koskettimiston alla, jottei
            valinta työnnä koskettimia ruudun alle. */}
        {valittuNuotti && valittu !== null && (
          <div className="field">
            <label htmlFor="melody-chord">{t('melody.chord')}</label>
            <div className="chip-row notation melody-chords">
              <button
                type="button"
                aria-label={t('melody.chordRemove')}
                aria-pressed={!valittuNuotti.chord}
                className={!valittuNuotti.chord ? 'primary' : ''}
                onClick={() => asetaSointu('')}
              >
                —
              </button>
              {(suggestions.length ? suggestions : ['C', 'G', 'Am', 'F', 'D', 'Em']).map((sointu) => (
                <button
                  type="button"
                  key={sointu}
                  aria-pressed={valittuNuotti.chord === sointu}
                  className={valittuNuotti.chord === sointu ? 'primary' : ''}
                  onClick={() => asetaSointu(sointu)}
                >
                  {sointu}
                </button>
              ))}
            </div>
            <input
              id="melody-chord"
              value={valittuNuotti.chord ?? ''}
              onChange={(e) => asetaSointu(e.target.value)}
              placeholder={t('melody.chordPlaceholder')}
              autoCapitalize="off"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        )}

        <div className="field">
          <label>{t('melody.meter')}</label>
          <div className="chip-row notation">
            {METERS.map((meter) => (
              <button
                type="button"
                key={meter}
                aria-pressed={m.meter === meter}
                className={m.meter === meter ? 'primary' : ''}
                onClick={() =>
                  setM((nyt) => {
                    const uusi = { ...nyt, meter };
                    // Kohotahti ei voi olla koko tahdin mittainen.
                    if (uusi.pickup && uusi.pickup >= tahdinPituus(meter)) delete uusi.pickup;
                    return uusi;
                  })
                }
              >
                {meter}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>{t('melody.pickup')}</label>
          <div className="chip-row notation">
            <button
              type="button"
              aria-pressed={!m.pickup}
              className={!m.pickup ? 'primary' : ''}
              onClick={() =>
                setM((nyt) => {
                  const { pickup: _pois, ...muut } = nyt;
                  return muut;
                })
              }
            >
              {t('melody.pickupNone')}
            </button>
            {KOHOTAHDIT.filter((k) => k.len < tahti).map((k) => (
              <button
                type="button"
                key={k.len}
                aria-pressed={m.pickup === k.len}
                className={m.pickup === k.len ? 'primary' : ''}
                onClick={() => setM((nyt) => ({ ...nyt, pickup: k.len }))}
              >
                {k.merkki}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="check">
            <input
              type="checkbox"
              checked={Boolean(m.tab)}
              onChange={(e) =>
                setM((nyt) => {
                  const { tab: _pois, ...muut } = nyt;
                  return e.target.checked ? { ...muut, tab: true } : muut;
                })
              }
            />
            {t('melody.tab')}
          </label>
        </div>

        <div className="button-row">
          <button type="submit" className="primary">
            {t('common.save')}
          </button>
          <button type="button" className="ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </div>
  );
}
