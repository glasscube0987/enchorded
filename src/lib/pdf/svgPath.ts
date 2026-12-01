/**
 * SVG-polun `d`-merkkijono PDF:n polkukomennoiksi.
 *
 * Nuottikuva (abcjs) ja omat merkinnät ovat SVG-polkuja. PDF tuntee vain
 * absoluuttiset siirrot, viivat ja kuutiolliset käyrät, joten suhteelliset
 * komennot, vaaka- ja pystyviivat, lyhennetyt käyrät ja neliölliset käyrät
 * muunnetaan niiksi. Kaari (A) korvataan suoralla – nuottikuva ja vedot
 * eivät käytä sitä, ja suora on parempi kuin puuttuva pala.
 *
 * Koordinaatit jäävät polun omiin yksiköihin; sivulle ne viedään
 * muunnosmatriisilla (`polkuOp`).
 */
import { n } from './writer';

const KOMENTO = /[MmLlHhVvCcSsQqTtAaZz]/;
const LUKU = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;

/** Erottelee komennot ja luvut: «M10-5.5.5» → M, 10, -5.5, .5. */
function osiksi(d: string): (string | number)[] {
  const osat: (string | number)[] = [];
  let i = 0;
  while (i < d.length) {
    const c = d[i];
    if (KOMENTO.test(c)) {
      osat.push(c);
      i++;
      continue;
    }
    if (c === ',' || c === ' ' || c === '\n' || c === '\t' || c === '\r') {
      i++;
      continue;
    }
    LUKU.lastIndex = i;
    const m = LUKU.exec(d);
    if (!m) {
      i++;
      continue;
    }
    osat.push(Number(m[0]));
    i = LUKU.lastIndex;
  }
  return osat;
}

/** Montako lukua kukin komento kuluttaa kerralla. */
const LUKUJA: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

export function svgPolkuPdf(d: string): string {
  const osat = osiksi(d);
  const ulos: string[] = [];
  let x = 0;
  let y = 0;
  let alkuX = 0;
  let alkuY = 0;
  // Edellisen käyrän ohjauspiste lyhennettyjä käyriä (S, T) varten.
  let ohjausC: [number, number] | null = null;
  let ohjausQ: [number, number] | null = null;
  let komento = '';
  let i = 0;

  const viiva = (nx: number, ny: number) => {
    ulos.push(`${n(nx)} ${n(ny)} l`);
    x = nx;
    y = ny;
  };
  const kayra = (x1: number, y1: number, x2: number, y2: number, nx: number, ny: number) => {
    ulos.push(`${n(x1)} ${n(y1)} ${n(x2)} ${n(y2)} ${n(nx)} ${n(ny)} c`);
    x = nx;
    y = ny;
  };
  const neliollinen = (qx: number, qy: number, nx: number, ny: number) => {
    // Neliöllinen käyrä tarkasti kuutiollisena: ohjauspisteet 2/3 matkalla.
    kayra(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), nx + (2 / 3) * (qx - nx), ny + (2 / 3) * (qy - ny), nx, ny);
  };

  while (i < osat.length) {
    const osa = osat[i];
    if (typeof osa === 'string') {
      komento = osa;
      i++;
      if (komento === 'Z' || komento === 'z') {
        ulos.push('h');
        x = alkuX;
        y = alkuY;
        ohjausC = ohjausQ = null;
        continue;
      }
    } else if (!komento) {
      i++;
      continue;
    }
    const iso = komento.toUpperCase();
    const maara = LUKUJA[iso];
    const luvut = osat.slice(i, i + maara);
    if (luvut.length < maara || luvut.some((l) => typeof l !== 'number')) {
      // Rikkinäinen polku: loppu ohitetaan eikä koko kuvaa hylätä.
      break;
    }
    i += maara;
    const v = luvut as number[];
    const suht = komento !== iso;
    const dx = suht ? x : 0;
    const dy = suht ? y : 0;
    let uusiC: [number, number] | null = null;
    let uusiQ: [number, number] | null = null;

    switch (iso) {
      case 'M':
        x = v[0] + dx;
        y = v[1] + dy;
        alkuX = x;
        alkuY = y;
        ulos.push(`${n(x)} ${n(y)} m`);
        // Siirron jälkeiset lukuparit ovat viivoja.
        komento = suht ? 'l' : 'L';
        break;
      case 'L':
        viiva(v[0] + dx, v[1] + dy);
        break;
      case 'H':
        viiva(v[0] + (suht ? x : 0), y);
        break;
      case 'V':
        viiva(x, v[0] + (suht ? y : 0));
        break;
      case 'C':
        uusiC = [v[2] + dx, v[3] + dy];
        kayra(v[0] + dx, v[1] + dy, v[2] + dx, v[3] + dy, v[4] + dx, v[5] + dy);
        break;
      case 'S': {
        const [x1, y1] = ohjausC ? [2 * x - ohjausC[0], 2 * y - ohjausC[1]] : [x, y];
        uusiC = [v[0] + dx, v[1] + dy];
        kayra(x1, y1, v[0] + dx, v[1] + dy, v[2] + dx, v[3] + dy);
        break;
      }
      case 'Q':
        uusiQ = [v[0] + dx, v[1] + dy];
        neliollinen(v[0] + dx, v[1] + dy, v[2] + dx, v[3] + dy);
        break;
      case 'T': {
        const q: [number, number] = ohjausQ ? [2 * x - ohjausQ[0], 2 * y - ohjausQ[1]] : [x, y];
        uusiQ = q;
        neliollinen(q[0], q[1], v[0] + dx, v[1] + dy);
        break;
      }
      case 'A':
        viiva(v[5] + dx, v[6] + dy);
        break;
    }
    ohjausC = uusiC;
    ohjausQ = uusiQ;
  }
  return ulos.join(' ');
}
