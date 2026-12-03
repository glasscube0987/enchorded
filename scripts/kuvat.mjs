/**
 * Kuvakaappaukset puhelimen koossa (393×852) tuotantobuildista.
 *
 *   npm run kuvat                       # build ja kaikki kuvat suomeksi
 *   node scripts/kuvat.mjs              # ilman buildia (dist/ on jo ajan tasalla)
 *   node scripts/kuvat.mjs --kieli=en --vain=lista,live
 *
 * Kuvat menevät kansioon `kuvat/` (ei versionhallinnassa). Kuvakaappaukset
 * ovat löytäneet toistuvasti vikoja joita testit eivät näe – päällekkäinen
 * värihierarkia, ruudun yli valuva painike, kahdelle riville kiertyvä
 * työkalurivi – joten käyttöliittymän muutos katsotaan kuvista ennen kuin se on
 * valmis. Kirjasto on keksitty: melodia tabeineen, osiot, setti ja merkintä,
 * jotta yksi ajo näyttää lehden kaikki lajit.
 *
 * Skripti käynnistää oman esikatselupalvelimensa eri porttiin kuin
 * selaintestit, joten se ei sotke niiden ajoa.
 */
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const PORTTI = 4180;
const OSOITE = `http://127.0.0.1:${PORTTI}/`;
const KANSIO = new URL('../kuvat/', import.meta.url);

const arg = (nimi, oletus) =>
  process.argv.find((a) => a.startsWith(`--${nimi}=`))?.split('=')[1] ?? oletus;
const kieli = arg('kieli', 'fi');
const vain = arg('vain', '')
  .split(',')
  .filter(Boolean);

const ch = (id, pos, symbol) => ({ id, pos, symbol });
const LAULUT = [
  {
    id: 's1', title: 'Satama yöllä', songKey: 'Am', meter: '4/4', createdAt: 1, updatedAt: 50, tags: ['oma', 'keikkakunto'],
    lines: [
      { id: 'm0', text: '', chords: [], section: { kind: 'intro' }, melody: { meter: '4/4', tab: true, notes: [
        { midi: 57, len: 4, repeat: 'start', chord: 'Am' }, { midi: 60, len: 4 }, { midi: 64, len: 4 }, { midi: 69, len: 4 },
        { midi: 67, len: 2, chord: 'G' }, { midi: 64, len: 2 }, { midi: 62, len: 4 }, { midi: 60, len: 8 },
        { midi: 65, len: 4, chord: 'F' }, { midi: 69, len: 4 }, { midi: 72, len: 4 }, { midi: 69, len: 4 },
        { midi: 64, len: 12, chord: 'E' }, { midi: null, len: 4, repeat: 'end' } ] } },
      { id: 'a1', text: 'Laivat nukkuu laiturissa', section: { kind: 'verse' }, chords: [ch('c1', 0, 'Am'), ch('c2', 14, 'F')] },
      { id: 'a2', text: 'valo piirtää veteen tien', chords: [ch('c3', 0, 'C'), ch('c4', 13, 'G')] },
      { id: 'b0', text: '', chords: [], bars: ['Am', 'F', 'C', 'G'], repeats: [{ start: true }, {}, {}, { end: true }] },
      { id: 'a3', text: 'Vie minut kotiin vielä', section: { kind: 'chorus' }, chords: [ch('c5', 0, 'F'), ch('c6', 10, 'C')] },
      { id: 'a4', text: 'ennen kuin aamu saa', chords: [ch('c7', 0, 'G'), ch('c8', 11, 'Am')] },
      { id: 'a5', text: 'Tuuli kääntää sivun auki ja tie vie pohjoiseen halki yön', section: { kind: 'verse' },
        chords: [ch('c9', 0, 'Am'), ch('c10', 13, 'F'), ch('c11', 30, 'C')] },
      { id: 'a6', text: 'nimi jää vain rantaan', chords: [ch('c12', 0, 'C'), ch('c13', 9, 'G')] },
    ],
  },
  { id: 's2', title: 'Kesäyön valssi', songKey: 'D', createdAt: 1, updatedAt: 40, tags: ['oma'],
    lines: [{ id: 'd1', text: 'Niitty hengittää hiljaa', chords: [ch('d1c', 0, 'D')] }] },
  { id: 's3', title: 'Vanha silta', songKey: 'Em', createdAt: 1, updatedAt: 30, tags: ['cover'],
    lines: [{ id: 'e1', text: 'Joki kantaa nimeäsi', chords: [] }] },
  { id: 's4', title: 'Pohjoiseen', songKey: 'G', createdAt: 1, updatedAt: 20, tags: ['keikkakunto'],
    lines: [{ id: 'f1', text: 'Tie on pitkä ja valkea', chords: [] }] },
];
const SETTI = { id: 'k1', name: 'Keikka 21.11.', songIds: ['s1', 's2', 's4'], createdAt: 1, updatedAt: 1 };
const MERKINTA = {
  id: 'n1', songId: 's1', lineId: 'a3', kind: 'stroke', unit: 'em', color: '#e0524f', width: 0.08, createdAt: 1,
  points: [5.7, 2.35, 5.5, 1.6, 7.6, 1.25, 10.2, 1.4, 10.6, 2.1, 9.7, 2.75, 7.3, 2.9, 5.7, 2.6, 5.6, 1.9],
};

/** Kuvat järjestyksessä: kukin jatkaa edellisen näkymästä. */
const KUVAT = [
  ['lista', async () => {}],
  ['editori', async (p) => {
    await p.locator('.song-card', { hasText: 'Satama yöllä' }).click();
    await p.waitForSelector('.lyrics .section');
  }],
  ['live', async (p) => {
    await p.getByRole('button', { name: 'Live', exact: true }).click();
    await p.waitForSelector('.live-view .sheet-line');
  }],
  ['asetukset', async (p) => {
    await p.goto(OSOITE);
    await p.waitForSelector('.song-card');
    await p.getByLabel(kieli === 'fi' ? 'Asetukset' : 'Settings', { exact: true }).click();
    await p.waitForSelector('.sheet');
  }],
];

async function odotaPalvelin() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(OSOITE)).ok) return;
    } catch {
      /* ei vielä pystyssä */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`esikatselupalvelin ei vastannut: ${OSOITE}`);
}

const palvelin = spawn('npx', ['vite', 'preview', '--port', String(PORTTI), '--strictPort', '--host', '127.0.0.1'], {
  stdio: 'ignore',
});
try {
  await odotaPalvelin();
  await mkdir(KANSIO, { recursive: true });
  const selain = await chromium.launch();
  const p = await (await selain.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 })).newPage();

  // Sovellus luo kannan ensin, sitten kylvö ja uudelleenlataus.
  await p.goto(OSOITE);
  await p.waitForSelector('.topbar');
  await p.evaluate(
    ({ kieli, laulut, setti, merkinta }) =>
      new Promise((resolve, reject) => {
        localStorage.setItem('enchorded.lang', kieli);
        const req = indexedDB.open('enchorded');
        req.onsuccess = () => {
          const tx = req.result.transaction(['songs', 'setlists', 'annotations'], 'readwrite');
          for (const s of laulut) tx.objectStore('songs').put(s);
          tx.objectStore('setlists').put(setti);
          tx.objectStore('annotations').put(merkinta);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      }),
    { kieli, laulut: LAULUT, setti: SETTI, merkinta: MERKINTA },
  );
  await p.reload();
  await p.waitForSelector('.song-card');

  for (const [nimi, valmistele] of KUVAT) {
    await valmistele(p);
    if (vain.length > 0 && !vain.includes(nimi)) continue;
    // Kirjasimet ja nuottikuva latautuvat laiskasti; annetaan niiden asettua.
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    const polku = new URL(`${nimi}.png`, KANSIO);
    await p.screenshot({ path: polku.pathname });
    console.log(polku.pathname);
  }
  await selain.close();
} finally {
  palvelin.kill();
}
