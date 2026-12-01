/**
 * Pieni PDF 1.4 -kirjoittaja: sivut, teksti ja polut.
 *
 * Kirjastoa ei tarvita, koska lehdellä on vain tekstiä ja viivoja.
 * Kirjasimina ovat PDF:n vakiokirjasimet (Courier, Helvetica), joita ei
 * upoteta: jokainen katseluohjelma tuntee ne. Courierin merkki on 0,6 em
 * kuten lehden omalla kirjasimella, joten soinnut pysyvät sarakkeissaan.
 *
 * Puhdas moduuli: ei selain-API:a, joten se testataan ilman selainta.
 */

export type Fontti = 'mono' | 'monoBold' | 'sans' | 'sansBold';

const FONTIT: Record<Fontti, { nimi: string; perusnimi: string }> = {
  mono: { nimi: 'F1', perusnimi: 'Courier' },
  monoBold: { nimi: 'F2', perusnimi: 'Courier-Bold' },
  sans: { nimi: 'F3', perusnimi: 'Helvetica' },
  sansBold: { nimi: 'F4', perusnimi: 'Helvetica-Bold' },
};

/** A4 pisteinä. */
export const A4 = { leveys: 595.28, korkeus: 841.89 };

export type Vari = [number, number, number];

/*
 * WinAnsiEncoding on Latin-1 lukuun ottamatta välejä 128–159. Sieltä
 * tarvitaan typografiset merkit; nuottimerkit ♯ ja ♭ kirjoitetaan
 * sointujen tavoin # ja b, koska vakiokirjasimissa niitä ei ole.
 */
const ERIKOISET: Record<string, number> = {
  '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148,
  '•': 149, '–': 150, '—': 151, '™': 153,
};
const KORVAAVAT: Record<string, string> = { '♯': '#', '♭': 'b', '♮': '', '−': '-', ' ': ' ' };

/** Teksti PDF-merkkijonon sisällöksi WinAnsi-koodattuna; tuntematon merkki on «?». */
export function winAnsi(teksti: string): string {
  let tulos = '';
  for (const merkki of teksti) {
    if (merkki in KORVAAVAT) {
      tulos += winAnsi(KORVAAVAT[merkki]);
      continue;
    }
    const koodi = merkki.codePointAt(0)!;
    let tavu: number;
    if (koodi >= 32 && koodi <= 126) tavu = koodi;
    else if (koodi >= 160 && koodi <= 255) tavu = koodi;
    else if (merkki in ERIKOISET) tavu = ERIKOISET[merkki];
    else tavu = 63;
    if (tavu === 40 || tavu === 41 || tavu === 92) tulos += '\\' + String.fromCharCode(tavu);
    else if (tavu > 126) tulos += '\\' + tavu.toString(8).padStart(3, '0');
    else tulos += String.fromCharCode(tavu);
  }
  return tulos;
}

/** Luku PDF:ään: enintään kolme desimaalia, ei tieteellistä merkintää. */
export function n(luku: number): string {
  if (!Number.isFinite(luku)) return '0';
  const pyoristetty = Math.round(luku * 1000) / 1000;
  return Object.is(pyoristetty, -0) ? '0' : String(pyoristetty);
}

function vari(v: Vari): string {
  return v.map((c) => n(c / 255)).join(' ');
}

export interface TekstiAjo {
  x: number;
  /** Peruslinja sivun koordinaatistossa (origo vasemmassa alakulmassa). */
  y: number;
  koko: number;
  fontti: Fontti;
  vari: Vari;
  teksti: string;
  /** Lisäväli merkkien välillä pisteinä (CSS:n letter-spacing). */
  vali?: number;
}

export function tekstiOp(a: TekstiAjo): string {
  const vali = a.vali ? `${n(a.vali)} Tc ` : '';
  return (
    `BT ${vari(a.vari)} rg /${FONTIT[a.fontti].nimi} ${n(a.koko)} Tf ${vali}` +
    `1 0 0 1 ${n(a.x)} ${n(a.y)} Tm (${winAnsi(a.teksti)}) Tj ET`
  );
}

export interface PolkuAjo {
  /** Muunnos polun omista yksiköistä sivulle: [a b c d e f]. */
  matriisi: [number, number, number, number, number, number];
  /** PDF:n polkukomennot (`svgPath.ts`). */
  komennot: string;
  tayta?: Vari;
  viiva?: Vari;
  paksuus?: number;
  pyorea?: boolean;
  /** Parillisuussääntö täytölle (SVG:n `fill-rule: evenodd`). */
  parillinen?: boolean;
}

export function polkuOp(p: PolkuAjo): string {
  if (!p.komennot.trim() || (!p.tayta && !p.viiva)) return '';
  const osat = ['q', `${p.matriisi.map(n).join(' ')} cm`];
  if (p.tayta) osat.push(`${vari(p.tayta)} rg`);
  if (p.viiva) {
    osat.push(`${vari(p.viiva)} RG`, `${n(p.paksuus ?? 1)} w`);
    if (p.pyorea) osat.push('1 J 1 j');
  }
  osat.push(p.komennot);
  const tayttaa = p.tayta ? (p.parillinen ? 'f*' : 'f') : '';
  osat.push(p.tayta && p.viiva ? (p.parillinen ? 'B*' : 'B') : p.viiva ? 'S' : tayttaa);
  osat.push('Q');
  return osat.join('\n');
}

export interface PdfTiedot {
  otsikko?: string;
  leveys?: number;
  korkeus?: number;
}

/**
 * Kokoaa sivut PDF-tiedostoksi. Jokainen sivu on lista sisältövirran
 * operaatioita (`tekstiOp`, `polkuOp`). Merkit ovat 7-bittisiä, joten
 * siirtymät voidaan laskea merkkijonon pituudesta.
 */
export function kirjoitaPdf(sivut: string[][], tiedot: PdfTiedot = {}): Uint8Array {
  const leveys = tiedot.leveys ?? A4.leveys;
  const korkeus = tiedot.korkeus ?? A4.korkeus;
  const oliot: string[] = [];
  const lisaa = (sisalto: string) => oliot.push(sisalto) ;

  // 1 luettelo, 2 sivupuu, 3 tiedot, 4–7 kirjasimet, sitten sivut ja virrat.
  lisaa('<< /Type /Catalog /Pages 2 0 R >>');
  const sivuOliot = sivut.map((_, i) => 8 + i * 2);
  lisaa(`<< /Type /Pages /Kids [${sivuOliot.map((o) => `${o} 0 R`).join(' ')}] /Count ${sivut.length} >>`);
  lisaa(`<< /Producer (Enchorded) /Title (${winAnsi(tiedot.otsikko ?? '')}) >>`);
  const fontit = Object.values(FONTIT);
  for (const f of fontit) {
    lisaa(`<< /Type /Font /Subtype /Type1 /BaseFont /${f.perusnimi} /Encoding /WinAnsiEncoding >>`);
  }
  const resurssit = `<< /Font << ${fontit.map((f, i) => `/${f.nimi} ${4 + i} 0 R`).join(' ')} >> >>`;
  sivut.forEach((ops, i) => {
    const virta = ops.filter(Boolean).join('\n');
    lisaa(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(leveys)} ${n(korkeus)}] /Resources ${resurssit} /Contents ${sivuOliot[i] + 1} 0 R >>`,
    );
    lisaa(`<< /Length ${virta.length} >>\nstream\n${virta}\nendstream`);
  });

  let pdf = '%PDF-1.4\n';
  const siirtymat: number[] = [];
  oliot.forEach((sisalto, i) => {
    siirtymat.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${sisalto}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${oliot.length + 1}\n0000000000 65535 f \n`;
  for (const s of siirtymat) pdf += `${String(s).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${oliot.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const tavut = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) tavut[i] = pdf.charCodeAt(i) & 0xff;
  return tavut;
}
