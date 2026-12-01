import { describe, expect, it } from 'vitest';
import { kirjoitaPdf, polkuOp, tekstiOp, winAnsi } from './writer';
import { svgPolkuPdf } from './svgPath';
import { sivuta } from './paginate';
import { asciiNimi, pdfNimi } from './nimi';

const tekstiksi = (tavut: Uint8Array) => String.fromCharCode(...tavut);

describe('PDF-kirjoittaja', () => {
  it('hakemiston siirtymät osoittavat olioihin', () => {
    const pdf = tekstiksi(kirjoitaPdf([[tekstiOp({ x: 10, y: 20, koko: 11, fontti: 'mono', vari: [0, 0, 0], teksti: 'Am' })], []]));
    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    const xref = Number(/startxref\n(\d+)/.exec(pdf)![1]);
    expect(pdf.slice(xref, xref + 4)).toBe('xref');
    const rivit = pdf.slice(xref).split('\n').slice(3).filter((r) => / n $/.test(r));
    rivit.forEach((rivi, i) => {
      const siirtyma = Number(rivi.slice(0, 10));
      expect(pdf.slice(siirtyma).startsWith(`${i + 1} 0 obj`)).toBe(true);
    });
    expect(pdf).toContain('/Count 2');
    expect(pdf).toContain('/BaseFont /Courier-Bold');
  });

  it('virran pituus vastaa sisältöä', () => {
    const pdf = tekstiksi(kirjoitaPdf([['0 0 m 10 10 l S']]));
    const m = /<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/.exec(pdf)!;
    expect(m[2].length).toBe(Number(m[1]));
  });

  it('WinAnsi: skandit oktaaleina, sulut suojattuina, nuottimerkit kirjaimina', () => {
    expect(winAnsi('yön')).toBe('y\\366n');
    expect(winAnsi('Ä (x)\\')).toBe('\\304 \\(x\\)\\\\');
    expect(winAnsi('C♯ B♭')).toBe('C# Bb');
    expect(winAnsi('a – b')).toBe('a \\226 b');
    expect(winAnsi('漢')).toBe('?');
  });

  it('polku: täyttö, viiva ja pyöreät päät', () => {
    const op = polkuOp({ matriisi: [1, 0, 0, -1, 0, 100], komennot: '0 0 m 5 5 l', viiva: [255, 0, 0], paksuus: 2, pyorea: true });
    expect(op).toContain('1 0 0 RG');
    expect(op).toContain('1 J 1 j');
    expect(op.trim().split('\n').slice(-2)).toEqual(['S', 'Q']);
    expect(polkuOp({ matriisi: [1, 0, 0, 1, 0, 0], komennot: '0 0 m' })).toBe('');
  });
});

describe('SVG-polku', () => {
  it('absoluuttiset ja suhteelliset viivat', () => {
    expect(svgPolkuPdf('M10 10L20 10l0 5H0V0Z')).toBe('10 10 m 20 10 l 20 15 l 0 15 l 0 0 l h');
  });

  it('siirron jälkeiset lukuparit ovat viivoja, tiiviit luvut erottuvat', () => {
    expect(svgPolkuPdf('m1 1 2 2-1.5.5')).toBe('1 1 m 3 3 l 1.5 3.5 l');
  });

  it('suhteellinen käyrä ja lyhennetty käyrä', () => {
    expect(svgPolkuPdf('M0 0c1 2 3 4 5 6s1 1 2 2')).toBe('0 0 m 1 2 3 4 5 6 c 7 8 6 7 7 8 c');
  });

  it('neliöllinen käyrä kuutiollisena', () => {
    expect(svgPolkuPdf('M0 0Q3 3 6 0')).toBe('0 0 m 2 2 4 2 6 0 c');
  });

  it('rikkinäinen loppu ohitetaan', () => {
    expect(svgPolkuPdf('M0 0L5')).toBe('0 0 m');
  });
});

describe('sivutus', () => {
  const lohko = (alku: number, loppu: number, osio: number) => ({ alku, loppu, osio });

  it('kaikki mahtuu yhdelle sivulle', () => {
    expect(sivuta([lohko(0, 100, 0), lohko(100, 200, 1)], 500)).toEqual([0]);
  });

  it('osio siirtyy kokonaisena seuraavalle sivulle', () => {
    // Osio 1 alkaa kohdassa 300 ja päättyisi 600:aan: ei mahdu, mutta mahtuu omalle sivulleen.
    const lohkot = [lohko(0, 300, 0), lohko(300, 450, 1), lohko(450, 600, 1)];
    expect(sivuta(lohkot, 500)).toEqual([0, 300]);
  });

  it('sivua pidempi osio katkeaa riveittäin', () => {
    const lohkot = [0, 1, 2, 3, 4, 5].map((k) => lohko(k * 100, k * 100 + 100, 0));
    expect(sivuta(lohkot, 250)).toEqual([0, 200, 400]);
  });
});

describe('tiedostonimi', () => {
  it('laulun nimestä, kielletyt merkit pois', () => {
    expect(pdfNimi('Satama yöllä')).toBe('Satama yöllä.pdf');
    expect(pdfNimi('A/B: "C"?')).toBe('AB C.pdf');
    expect(pdfNimi('   ')).toBe('laulu.pdf');
  });

  it('latauksen nimi ilman ääkkösiä', () => {
    expect(asciiNimi('Satama yöllä.pdf')).toBe('Satama yolla.pdf');
    expect(asciiNimi('Åland ÄÖ.pdf')).toBe('Aland AO.pdf');
    expect(asciiNimi('漢字.pdf')).toBe('laulu.pdf');
  });
});
