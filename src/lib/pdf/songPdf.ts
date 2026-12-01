/**
 * Laulun PDF: mitataan sama lehti jonka tuloste näyttää ja kirjoitetaan se
 * PDF:ksi.
 *
 * Asennetussa iPhone-sovelluksessa selaimen tulostus (`window.print`) ei
 * avaudu lainkaan, eikä natiivikuoressa sitä ole. PDF tehdään siksi itse ja
 * annetaan jakovalikkoon: Tallenna Tiedostoihin, Tulosta, AirDrop.
 *
 * Lehti kloonataan ruudun ulkopuolelle näkyviin ja paperin väreihin
 * (`.paperi`). Piilotettua lehteä ei mitata – tulosteen sääntö – vaan kloonia,
 * joka on ladottu oikeasti. Klooni ladotaan lehden omalla kirjasinkoolla ja
 * skaalataan sivulle kokonaisena, jotta merkintöjen vedot, jotka on laskettu
 * lehden em-koosta, osuvat kohdalleen. Selain-API:t ovat vain tässä
 * moduulissa; kirjoittaja, polkumuunnin ja sivutus ovat puhtaita.
 */
import { nuotitValmiina } from '../abcRender';
import { sivuta } from './paginate';
import type { Lohko } from './paginate';
import { svgPolkuPdf } from './svgPath';
import { A4, kirjoitaPdf, polkuOp, tekstiOp } from './writer';
import type { Fontti, Vari } from './writer';

/** Sivun marginaali pisteinä. */
const MARGINAALI = 42;
/** Tulosteen kirjasinkoko pisteinä; lehden leveys mitoitetaan sen mukaan. */
const KOKO_PT = 11;
const SISALTO_PT = A4.leveys - 2 * MARGINAALI;
const SIVU_PT = A4.korkeus - 2 * MARGINAALI;

function lueVari(css: string): Vari | null {
  const m = /rgba?\(([^)]+)\)/.exec(css);
  if (!m) return null;
  const [r, g, b, a] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  if (a === 0) return null;
  return [r, g, b];
}

function fontti(tyyli: CSSStyleDeclaration): Fontti {
  const mono = /mono|courier/i.test(tyyli.fontFamily);
  const lihava = Number(tyyli.fontWeight) >= 600 || tyyli.fontWeight === 'bold';
  return mono ? (lihava ? 'monoBold' : 'mono') : lihava ? 'sansBold' : 'sans';
}

function nakyva(el: Element): boolean {
  const tyyli = getComputedStyle(el);
  return tyyli.visibility === 'visible' && tyyli.display !== 'none' && Number(tyyli.opacity) > 0;
}

interface Kohde {
  /** Sivu, jolle kohde kuuluu (lohkon mukaan). */
  ankkuri: Element | null;
  /** Yläreuna kloonin koordinaatistossa (px), varalla jos ankkuria ei ole. */
  yla: number;
  piirra: (sivunAlku: number) => string;
}

/**
 * Tekee PDF:n lehdestä. `lehti` on editorin piilotettu `.song-sheet`.
 */
export async function songPdf(lehti: HTMLElement, otsikko: string): Promise<Blob> {
  await nuotitValmiina();
  await document.fonts?.ready;

  const em = parseFloat(getComputedStyle(lehti).fontSize) || 16;
  const isanta = document.createElement('div');
  isanta.setAttribute('aria-hidden', 'true');
  isanta.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none;';
  const klooni = lehti.cloneNode(true) as HTMLElement;
  klooni.classList.add('paperi');
  klooni.style.width = `${(SISALTO_PT / KOKO_PT) * em}px`;
  klooni.style.fontSize = `${em}px`;
  isanta.appendChild(klooni);
  document.body.appendChild(isanta);

  try {
    const juuri = klooni.getBoundingClientRect();
    const mittakaava = SISALTO_PT / juuri.width;
    const sivunKorkeusPx = SIVU_PT / mittakaava;

    // Sivulle: kloonin px → pisteet, y alaspäin → ylöspäin.
    const xPt = (x: number) => MARGINAALI + (x - juuri.left) * mittakaava;
    const yPt = (y: number, alku: number) => A4.korkeus - MARGINAALI - (y - juuri.top - alku) * mittakaava;

    /* Lohkot sivutusta varten: otsikko ja rivit. Rivi kuuluu osioonsa, jotta
       osio pysyy yhdellä sivulla jos se mahtuu. */
    const osiot = [...klooni.querySelectorAll('.sheet-section')];
    const lohkoElementit = [...klooni.querySelectorAll('.sheet-head, .sheet-line')];
    const lohkot: Lohko[] = lohkoElementit.map((el) => {
      const b = el.getBoundingClientRect();
      const osio = el.closest('.sheet-section');
      return {
        alku: b.top - juuri.top,
        loppu: b.bottom - juuri.top,
        osio: osio ? osiot.indexOf(osio) : -1 - lohkoElementit.indexOf(el),
      };
    });
    const alut = sivuta(lohkot, sivunKorkeusPx);
    const sivuKohdalle = (y: number) => {
      let s = 0;
      while (s + 1 < alut.length && alut[s + 1] <= y + 0.5) s++;
      return s;
    };

    const kohteet: Kohde[] = [];

    /* Tekstit. Osittain rivittyvä teksti (pitkä otsikko) jaetaan näyttöriveihin
       merkki kerrallaan; lehden rivit ovat yhtä riviä. */
    const kulkija = document.createTreeWalker(klooni, NodeFilter.SHOW_TEXT);
    for (let solmu = kulkija.nextNode(); solmu; solmu = kulkija.nextNode()) {
      const teksti = solmu.textContent ?? '';
      const vanhempi = solmu.parentElement;
      if (!vanhempi || !teksti.trim() || !nakyva(vanhempi)) continue;
      if (vanhempi.closest('svg')) {
        const svgTeksti = vanhempi.closest('text') ?? vanhempi;
        const b = svgTeksti.getBoundingClientRect();
        if (b.width === 0) continue;
        const tyyli = getComputedStyle(svgTeksti);
        const vari = lueVari(tyyli.fill) ?? [0, 0, 0];
        const koko = b.height * 0.8;
        kohteet.push({
          ankkuri: svgTeksti.closest('.sheet-line, .sheet-head'),
          yla: b.top - juuri.top,
          piirra: (alku) =>
            tekstiOp({
              x: xPt(b.left),
              y: yPt(b.bottom - b.height * 0.22, alku),
              koko: koko * mittakaava,
              fontti: fontti(tyyli),
              vari,
              teksti: teksti.trim(),
            }),
        });
        continue;
      }
      const tyyli = getComputedStyle(vanhempi);
      const vari = lueVari(tyyli.color) ?? [0, 0, 0];
      const koko = parseFloat(tyyli.fontSize);
      const muunnettu = tyyli.textTransform === 'uppercase' ? teksti.toUpperCase() : teksti;
      const vali = parseFloat(tyyli.letterSpacing) || 0;
      const alue = document.createRange();
      // Näyttörivit: peräkkäiset merkit samalla korkeudella.
      const ajot: { alku: number; loppu: number; b: DOMRect }[] = [];
      alue.selectNodeContents(solmu);
      const laatikot = alue.getClientRects();
      if (laatikot.length <= 1) {
        if (laatikot.length === 1) ajot.push({ alku: 0, loppu: teksti.length, b: laatikot[0] });
      } else {
        for (let i = 0; i < teksti.length; i++) {
          alue.setStart(solmu, i);
          alue.setEnd(solmu, i + 1);
          const b = alue.getBoundingClientRect();
          const viimeinen = ajot[ajot.length - 1];
          if (viimeinen && Math.abs(viimeinen.b.top - b.top) < koko / 2) viimeinen.loppu = i + 1;
          else ajot.push({ alku: i, loppu: i + 1, b });
        }
      }
      for (const ajo of ajot) {
        const osa = muunnettu.slice(ajo.alku, ajo.loppu).replace(/\s+$/, '');
        if (!osa.trim()) continue;
        const b = ajo.b;
        // Peruslinja: rivilaatikon keskeltä puoli x-korkeutta alemmas.
        const peruslinja = b.top + b.height / 2 + koko * 0.32;
        kohteet.push({
          ankkuri: vanhempi.closest('.sheet-line, .sheet-head'),
          yla: b.top - juuri.top,
          piirra: (alku) =>
            tekstiOp({
              x: xPt(b.left),
              y: yPt(peruslinja, alku),
              koko: koko * mittakaava,
              fontti: fontti(tyyli),
              vari,
              teksti: osa,
              vali: vali * mittakaava,
            }),
        });
      }
    }

    /* Tekstikenttien kehykset: kenttä rajautuu paperilla kehyksellä. */
    for (const kentta of klooni.querySelectorAll('.annot-text-body.boxed')) {
      if (!nakyva(kentta)) continue;
      const b = kentta.getBoundingClientRect();
      const tyyli = getComputedStyle(kentta);
      const reuna = lueVari(tyyli.borderTopColor);
      const paksuus = parseFloat(tyyli.borderTopWidth) || 1;
      if (!reuna) continue;
      kohteet.push({
        ankkuri: kentta.closest('.sheet-line'),
        yla: b.top - juuri.top,
        piirra: (alku) =>
          polkuOp({
            matriisi: [1, 0, 0, 1, 0, 0],
            komennot: `${xPt(b.left)} ${yPt(b.bottom, alku)} ${b.width * mittakaava} ${b.height * mittakaava} re`,
            viiva: reuna,
            paksuus: paksuus * mittakaava,
          }),
      });
    }

    /* Polut: nuottikuva ja omat vedot. Polun omat yksiköt viedään sivulle
       muunnosmatriisilla, joten kaaret ja käyrät säilyvät tarkkoina. */
    for (const el of klooni.querySelectorAll('svg path')) {
      const polku = el as SVGPathElement;
      const d = polku.getAttribute('d');
      if (!d || !nakyva(polku)) continue;
      const ctm = polku.getScreenCTM();
      if (!ctm) continue;
      const tyyli = getComputedStyle(polku);
      const tayta = tyyli.fill === 'none' ? null : lueVari(tyyli.fill);
      const viiva = tyyli.stroke === 'none' ? null : lueVari(tyyli.stroke);
      if (!tayta && !viiva) continue;
      const komennot = svgPolkuPdf(d);
      const b = polku.getBoundingClientRect();
      kohteet.push({
        ankkuri: polku.closest('.sheet-line, .sheet-head'),
        yla: b.top - juuri.top,
        piirra: (alku) => {
          // Sivumuunnos P = [s 0 0 -s ex ey] koostettuna polun CTM:n kanssa.
          const s = mittakaava;
          const ex = MARGINAALI - juuri.left * s;
          const ey = A4.korkeus - MARGINAALI + (juuri.top + alku) * s;
          return polkuOp({
            matriisi: [s * ctm.a, -s * ctm.b, s * ctm.c, -s * ctm.d, s * ctm.e + ex, -s * ctm.f + ey],
            komennot,
            tayta: tayta ?? undefined,
            viiva: viiva ?? undefined,
            paksuus: parseFloat(tyyli.strokeWidth) || 1,
            pyorea: tyyli.strokeLinecap === 'round',
            parillinen: tyyli.fillRule === 'evenodd',
          });
        },
      });
    }

    const sivut: string[][] = alut.map(() => []);
    for (const kohde of kohteet) {
      const ankkuri = kohde.ankkuri ? lohkoElementit.indexOf(kohde.ankkuri) : -1;
      const s = sivuKohdalle(ankkuri >= 0 ? lohkot[ankkuri].alku : kohde.yla);
      sivut[s].push(kohde.piirra(alut[s]));
    }
    const tavut = kirjoitaPdf(sivut, { otsikko });
    return new Blob([tavut], { type: 'application/pdf' });
  } finally {
    isanta.remove();
  }
}
