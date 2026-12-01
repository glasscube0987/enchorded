/**
 * Nuottikuvan piirto abcjs-kirjastolla.
 *
 * abcjs on sovelluksen ainoa ajonaikainen riippuvuus Reactin lisäksi, ja se on
 * nykyistä sovellusta suurempi. Siksi se ladataan vasta kun laulussa on
 * melodia (`import()` → oma tiedostonsa), ja service worker tallentaa sen
 * ensimmäisellä latauksella. Kirjaston kutsut asuvat vain tässä moduulissa,
 * kuten muutkin selain-API:t: natiivikuoressa vaihdetaan tämä eikä etsitä
 * kutsuja komponenttien seasta.
 *
 * **Yksi piirros, monta paikkaa.** Sama melodia näkyy editorin rivillä,
 * piilotetulla tulostelehdellä ja live-tilassa. Se piirretään kerran omaan,
 * ruudun ulkopuoliseen isäntään ja viedään kaikkiin valmiina SVG:nä
 * (välimuisti avaimella). Kirjasto mittaa tekstinsä omalla
 * mittauselementillään, joten piirros on sama vaikka kohde olisi
 * `display: none` – se on tarkistettu vertaamalla – mutta tuloste ei silti
 * nojaa siihen. Väri on `currentColor`, joten teema ja paperi tulevat CSS:stä
 * eikä piirros vanhene teeman vaihtuessa.
 */
import type { AbcVisualParams, TuneObject } from 'abcjs';
import { ALKU_EM, TAHTI_EM } from './melody';

type Abcjs = typeof import('abcjs');

let lataus: Promise<Abcjs> | null = null;

/** Kirjasto, ladattuna kerran. Epäonnistunut lataus yritetään seuraavalla kerralla uudelleen. */
export function loadAbcjs(): Promise<Abcjs> {
  if (!lataus) {
    lataus = import('abcjs')
      .then((mod) => ((mod as unknown as { default?: Abcjs }).default ?? mod) as Abcjs)
      .catch((err: unknown) => {
        lataus = null;
        throw err;
      });
  }
  return lataus;
}

/* Piirtoyksikkö: yksi em on 22 piirtopikseliä – viivasto on silloin noin
   kahden tekstirivin korkuinen. Nuottikuva skaalautuu rivin
   fonttikoon mukana kuten teksti, joten merkintöjen em-koordinaatisto pätee
   myös melodiariville. */
const PX_EM = 22;

export interface PiirtoAsetukset {
  /** Kitaratabulatuuri nuottien alle. */
  tab?: boolean;
  /** Montako tahtia riville (vaikuttaa piirtoleveyteen). */
  barsPerLine: number;
}

function asetukset(opts: PiirtoAsetukset): AbcVisualParams {
  return {
    staffwidth: (ALKU_EM + TAHTI_EM * opts.barsPerLine) * PX_EM,
    scale: 1,
    paddingleft: 0,
    paddingright: 2,
    paddingtop: 0,
    paddingbottom: 4,
    add_classes: true,
    foregroundColor: 'currentColor',
    ...(opts.tab ? { tablature: [{ instrument: 'guitar' as const, label: '' }] } : {}),
  };
}

/**
 * Antaa SVG:lle em-mitat. Kirjasto kirjoittaa leveyden ja korkeuden
 * pikseleinä; ne korvataan viewBoxilla ja em-leveydellä.
 */
function emMitoiksi(svg: SVGSVGElement): void {
  const leveys = Number(svg.getAttribute('width')) || svg.viewBox.baseVal?.width || 0;
  const korkeus = Number(svg.getAttribute('height')) || svg.viewBox.baseVal?.height || 0;
  if (!svg.getAttribute('viewBox') && leveys && korkeus) {
    svg.setAttribute('viewBox', `0 0 ${leveys} ${korkeus}`);
  }
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.style.width = `${leveys / PX_EM}em`;
  svg.style.maxWidth = 'none';
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
}

let isanta: HTMLDivElement | null = null;

/** Ruudun ulkopuolinen isäntä: piirros ei välähdä näkyviin ennen kuin se on valmis. */
function piirtoIsanta(): HTMLDivElement {
  if (!isanta || !isanta.isConnected) {
    isanta = document.createElement('div');
    isanta.setAttribute('aria-hidden', 'true');
    isanta.style.cssText = 'position:fixed;left:-10000px;top:0;width:2000px;pointer-events:none;';
    document.body.appendChild(isanta);
  }
  return isanta;
}

const valmiit = new Map<string, string>();
const kesken = new Set<Promise<unknown>>();

/** SVG-merkkijono välimuistista, jos sama piirros on jo tehty. */
export function cachedSvg(abc: string, opts: PiirtoAsetukset): string | undefined {
  return valmiit.get(avain(abc, opts));
}

function avain(abc: string, opts: PiirtoAsetukset): string {
  return `${opts.tab ? 't' : 'n'}${opts.barsPerLine}\n${abc}`;
}

/** Piirtää melodian ja palauttaa SVG:n merkkijonona. */
export function renderToSvg(abc: string, opts: PiirtoAsetukset): Promise<string> {
  const k = avain(abc, opts);
  const valmis = valmiit.get(k);
  if (valmis !== undefined) return Promise.resolve(valmis);
  const tyo = loadAbcjs().then((abcjs) => {
    const host = piirtoIsanta();
    const kohde = document.createElement('div');
    host.appendChild(kohde);
    try {
      abcjs.renderAbc(kohde, abc, asetukset(opts));
      const svg = kohde.querySelector('svg');
      if (!svg) throw new Error('nuottikuva ei piirtynyt');
      emMitoiksi(svg);
      const merkit = svg.outerHTML;
      valmiit.set(k, merkit);
      return merkit;
    } finally {
      kohde.remove();
    }
  });
  kesken.add(tyo);
  const pois = () => kesken.delete(tyo);
  tyo.then(pois, pois);
  return tyo;
}

/** Onko jokin piirto kesken. */
export function piirtoKesken(): boolean {
  return kesken.size > 0;
}

/**
 * Odottaa kesken olevat piirrot. Tuloste kutsuu tätä ennen tulostusvalikkoa,
 * jottei paperille jää latausteksti nuottien paikalle.
 */
export async function nuotitValmiina(): Promise<void> {
  await Promise.allSettled([...kesken]);
}

/** Elementti piirroksessa: kirjaston sisäinen rakenne, vain tarvittu osa. */
interface Piirretty {
  el_type?: string;
  startChar?: number;
  abselem?: { elemset?: Element[] };
}

/**
 * Piirroksen nuottikuvat järjestyksessä, viivastoittain (nuotit, tabi).
 *
 * Nuotti tunnistetaan järjestysnumerostaan viivastolla eikä ABC-tekstin
 * kohdasta: kun tabi on päällä, kirjasto ilmoittaa kohdat yhden merkin verran
 * siirtyneinä, ja kohtaan perustuva valinta osui nuottien väliin. Tabin numero
 * ei ole samassa järjestyksessä – tauolla ei ole tabissa kuvaa – joten se
 * pariutetaan viivaston nuottiin saman piirroksen sisäisellä kohdalla, joka
 * on niille sama vaikka se onkin siirtynyt.
 */
function nuottikuvat(tune: TuneObject): Piirretty[][] {
  const viivastot: Piirretty[][] = [];
  const rivit = (tune as unknown as { lines?: { staff?: { voices?: Piirretty[][] }[] }[] }).lines ?? [];
  for (const rivi of rivit) {
    (rivi.staff ?? []).forEach((staff, s) => {
      viivastot[s] ??= [];
      for (const el of staff.voices?.[0] ?? []) {
        if (el.el_type === 'note' || el.el_type === 'tabNumber') viivastot[s].push(el);
      }
    });
  }
  return viivastot;
}

/** Interaktiivinen piirros lakanassa: napautus kertoo nuottikuvan järjestysnumeron. */
export async function renderInto(
  el: HTMLElement,
  abc: string,
  opts: PiirtoAsetukset,
  onTap: (kuva: number) => void,
): Promise<TuneObject | null> {
  const abcjs = await loadAbcjs();
  if (!el.isConnected) return null;
  let nuotit: Piirretty[] = [];
  const [tune] = abcjs.renderAbc(el, abc, {
    ...asetukset(opts),
    // Myös tabin numero valitsee nuottinsa: sormi osuu siihen yhtä hyvin.
    selectTypes: ['note', 'tabNumber' as 'note'],
    selectionColor: 'currentColor',
    clickListener: (elem) => {
      const napautettu = elem as unknown as Piirretty;
      let i = nuotit.indexOf(napautettu);
      if (i < 0 && napautettu.startChar !== undefined) {
        i = nuotit.findIndex((n) => n.startChar === napautettu.startChar);
      }
      if (i >= 0) onTap(i);
    },
  });
  if (tune) nuotit = nuottikuvat(tune)[0] ?? [];
  const svg = el.querySelector('svg');
  if (svg) emMitoiksi(svg);
  return tune ?? null;
}

/** Korostaa annetut nuottikuvat (viivaston järjestysnumeroin) ja niiden tabin numerot. */
export function highlight(tune: TuneObject, kuvat: number[], luokka: string): void {
  const [nuotit = [], ...muut] = nuottikuvat(tune);
  const kohdat = new Set(kuvat.map((i) => nuotit[i]?.startChar).filter((k) => k !== undefined));
  nuotit.forEach((el, i) => {
    for (const svgEl of el.abselem?.elemset ?? []) svgEl.classList.toggle(luokka, kuvat.includes(i));
  });
  for (const viivasto of muut) {
    for (const el of viivasto) {
      const osuu = el.startChar !== undefined && kohdat.has(el.startChar);
      for (const svgEl of el.abselem?.elemset ?? []) svgEl.classList.toggle(luokka, osuu);
    }
  }
}

/**
 * Hakee kirjaston taustalla, jos kirjastossa on yksikin melodia.
 *
 * Lavalla ei välttämättä ole verkkoa. Ilman esilatausta melodia, jota ei ole
 * kertaakaan avattu verkossa ollessa, näkyisi keikalla vain sävelniminä.
 */
export function preloadIfNeeded(hasMelody: boolean): void {
  if (!hasMelody || typeof navigator === 'undefined' || navigator.onLine === false) return;
  const ajasta =
    (globalThis as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback ??
    ((cb: () => void) => setTimeout(cb, 2000));
  ajasta(() => {
    loadAbcjs().catch(() => {
      /* Esilataus on vain varautumista; epäonnistuminen näkyy vasta piirrossa. */
    });
  });
}
