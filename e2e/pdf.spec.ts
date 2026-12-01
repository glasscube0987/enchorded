/**
 * PDF-vienti.
 *
 * Asennetussa iPhone-sovelluksessa selaimen tulostus ei avautunut lainkaan,
 * joten «Export PDF» tekee PDF:n itse ja antaa sen jakovalikkoon. Testiselain
 * ei tue jakamista, joten PDF tulee latauksena ja sen sisältö luetaan siitä.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { DB_VERSION, laulu } from './apu';
import type { Song } from '../src/lib/types';

async function avaaKylvettyna(page: Page, song: Song, merkinnat: object[] = []) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('sanoittaja.lang', 'en'));
  await page.reload();
  await page.waitForSelector('.topbar');
  await page.evaluate(
    ({ s, m, versio }) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('sanoittaja', versio);
        req.onsuccess = () => {
          const tx = req.result.transaction(['songs', 'annotations'], 'readwrite');
          tx.objectStore('songs').put(s);
          for (const merkinta of m) tx.objectStore('annotations').put(merkinta);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      }),
    { s: song as unknown as Record<string, unknown>, m: merkinnat, versio: DB_VERSION },
  );
  await page.reload();
  await page.locator('.song-card').first().click();
  await page.waitForSelector('.lyrics .section');
}

async function viePdf(page: Page): Promise<{ nimi: string; sisalto: string }> {
  const lataus = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PDF' }).click();
  const tiedosto = await lataus;
  const polku = await tiedosto.path();
  // WebKit korvaa latauksen nimessä välilyönnit alaviivoilla; nimi on muuten sama.
  return { nimi: tiedosto.suggestedFilename().replace(/_/g, ' '), sisalto: readFileSync(polku!, 'latin1') };
}

const melodia = {
  id: 'm1',
  text: '',
  chords: [],
  section: { kind: 'intro' as const },
  melody: {
    meter: '4/4',
    tab: true,
    notes: [
      { midi: 69, len: 4, chord: 'Am' },
      { midi: 72, len: 4 },
      { midi: 76, len: 4 },
      { midi: 72, len: 4 },
    ],
  },
};

test('PDF sisältää lehden: otsikon, sanat, soinnut, nuotit ja merkinnät', async ({ page }) => {
  const song = laulu({ lines: [melodia, ...laulu().lines] });
  const veto = {
    id: 'v1',
    songId: 'testi',
    lineId: 'l1',
    kind: 'stroke',
    unit: 'em',
    color: '#e0524f',
    width: 0.08,
    points: [1, 0.5, 4, 0.5, 4, 2, 1, 2],
  };
  await avaaKylvettyna(page, song, [veto]);
  await expect(page.locator('.melody-row svg')).toBeVisible();

  const { nimi, sisalto } = await viePdf(page);
  expect(nimi).toBe('Kuu valaisee.pdf');
  expect(sisalto.startsWith('%PDF-1.4')).toBe(true);
  expect(sisalto).toContain('/Count 1');
  expect(sisalto).toContain('(Kuu valaisee) Tj');
  // Skandit WinAnsi-koodattuina, ja soinnut Courier-lihavalla (F2).
  expect(sisalto).toContain('(kuu valaisee y\\366n) Tj');
  expect(sisalto).toMatch(/\/F2 [\d.]+ Tf 1 0 0 1 [\d.]+ [\d.]+ Tm \(Am/);
  // Nuottikuva on polkuja ja melodian sointu tekstiä.
  expect((sisalto.match(/ c\n?/g) ?? []).length).toBeGreaterThan(50);
  expect(sisalto).toMatch(/\(Am\) Tj/);
  // Veto paperin punaisella (#c43d2b) ja pyöreillä päillä.
  expect(sisalto).toContain('0.769 0.239 0.169 RG');
  expect(sisalto).toContain('1 J 1 j');
});

test('pitkä laulu jakautuu sivuille osioiden väleistä', async ({ page }) => {
  const lines = Array.from({ length: 12 }, (_, o) =>
    Array.from({ length: 8 }, (_, r) => ({
      id: `o${o}r${r}`,
      text: `osio ${o + 1} rivi ${r + 1} jossa on sanoja`,
      chords: [{ id: `c${o}${r}`, pos: 0, symbol: 'G' }],
      ...(r === 0 ? { section: { kind: 'verse' as const } } : {}),
    })),
  ).flat();
  await avaaKylvettyna(page, laulu({ title: 'Yö ja päivä', lines }));
  const { nimi, sisalto } = await viePdf(page);
  // Latauksen nimi ilman ääkkösiä: Chromium hylkäsi ne ja tallensi nimellä «download».
  expect(nimi).toBe('Yo ja paiva.pdf');
  const sivuja = Number(/\/Count (\d+)/.exec(sisalto)![1]);
  expect(sivuja).toBeGreaterThan(1);

  // Osio ei katkea: jokaisen osion rivit ovat samalla sivulla.
  const virrat = [...sisalto.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1]);
  for (let o = 1; o <= 12; o++) {
    const sivut = virrat.flatMap((v, i) => (v.includes(`(osio ${o} rivi`) ? [i] : []));
    expect(sivut, `osio ${o}`).toHaveLength(1);
  }
});
