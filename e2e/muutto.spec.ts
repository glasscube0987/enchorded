/**
 * Kirjaston siirto nimenvaihdon yli (`sanoittaja` → `enchorded`).
 *
 * Alkuperä ei vaihtunut, vain kannan ja avainten nimet: ilman siirtoa
 * päivittynyt sovellus olisi näyttänyt tyhjän kirjaston, vaikka laulut ovat
 * laitteella. Vanha kanta kylvetään samaan alkuperään sivulla, jossa
 * sovelluksen koodi ei aja, jotta siirto kohtaa sen ensimmäisellä käynnistyksellä.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { DB_VERSION, laulu } from './apu';

type Rivit = Record<string, unknown[]>;

async function kylva(page: Page, kanta: string, rivit: Rivit, avaimet: Record<string, string> = {}) {
  await page.evaluate(
    ({ kanta, rivit, avaimet, versio }) =>
      new Promise<void>((resolve, reject) => {
        for (const [k, v] of Object.entries(avaimet)) localStorage.setItem(k, v);
        const req = indexedDB.open(kanta, versio);
        req.onupgradeneeded = () => {
          const db = req.result;
          db.createObjectStore('songs', { keyPath: 'id' });
          db.createObjectStore('setlists', { keyPath: 'id' });
          db.createObjectStore('recordings', { keyPath: 'id' }).createIndex('songId', 'songId');
          db.createObjectStore('annotations', { keyPath: 'id' }).createIndex('songId', 'songId');
        };
        req.onsuccess = () => {
          const tx = req.result.transaction(Object.keys(rivit), 'readwrite');
          for (const [varasto, lista] of Object.entries(rivit)) {
            for (const rivi of lista) {
              // Nauhoitteen ääni blobina, kuten sovellus sen tallentaa.
              const r = rivi as Record<string, unknown>;
              tx.objectStore(varasto).put(varasto === 'recordings' ? { ...r, blob: new Blob(['ääni']) } : r);
            }
          }
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      }),
    { kanta, rivit, avaimet, versio: DB_VERSION },
  );
}

function lue(page: Page, kanta: string, varasto: string): Promise<{ id: string }[]> {
  return page.evaluate(
    ({ kanta, varasto }) =>
      new Promise<{ id: string }[]>((resolve, reject) => {
        const req = indexedDB.open(kanta);
        req.onsuccess = () => {
          const all = req.result.transaction(varasto).objectStore(varasto).getAll();
          all.onsuccess = () => {
            req.result.close();
            resolve(all.result);
          };
          all.onerror = () => reject(all.error);
        };
        req.onerror = () => reject(req.error);
      }),
    { kanta, varasto },
  );
}

const setti = { id: 'keikka', name: 'Keikka', songIds: ['testi'], createdAt: 1, updatedAt: 1 };
const veto = {
  id: 'v1', songId: 'testi', lineId: 'l1', kind: 'stroke', unit: 'em', color: '#e0524f',
  width: 0.08, points: [1, 0.5, 4, 0.5], createdAt: 1,
};
const nauhoite = { id: 'n1', songId: 'testi', name: 'Demo', mimeType: 'audio/webm', durationMs: 1000, createdAt: 1 };

test('vanhan nimen kirjasto, setit, merkinnät ja asetukset siirtyvät kerran', async ({ page, browserName }) => {
  // Sama alkuperä, mutta sovellus ei käynnisty: siirto ei ehdi ajaa ennen kylvöä.
  await page.goto('/manifest.webmanifest');
  /* Playwrightin WebKit ei tallenna blobia kantaan (CLAUDE.md), joten
     nauhoite kylvetään vain Chromiumissa. */
  const nauhoitteet = browserName === 'webkit' ? [] : [nauhoite];
  await kylva(
    page,
    'sanoittaja',
    { songs: [laulu()], setlists: [setti], annotations: [veto], recordings: nauhoitteet },
    { 'sanoittaja.lang': 'fi', 'sanoittaja.theme': 'light' },
  );

  await page.goto('/');
  await expect(page.locator('.song-card .title')).toHaveText('Kuu valaisee');
  // Kieli siirtyi: näkymä on suomeksi, ja teema on vaalea.
  await expect(page.getByRole('button', { name: '+ Uusi laulu' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Keikka', exact: true })).toBeVisible();

  expect((await lue(page, 'enchorded', 'annotations')).map((r) => r.id)).toEqual(['v1']);
  expect((await lue(page, 'enchorded', 'recordings')).map((r) => r.id)).toEqual(nauhoitteet.map((r) => r.id));
  // Vanha kanta jää varaksi.
  expect((await lue(page, 'sanoittaja', 'songs')).map((r) => r.id)).toEqual(['testi']);

  /* Toinen käynnistys ei kopioi uudelleen: uudella nimellä poistettu ei palaa,
     vaikka uusi kanta olisi taas tyhjä. Tyhjennetään siksi kokonaan – setin
     jättäminen estäisi kopion jo «vain tyhjään» -ehdon kautta. */
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('enchorded');
        req.onsuccess = () => {
          const tx = req.result.transaction(['songs', 'setlists'], 'readwrite');
          tx.objectStore('songs').clear();
          tx.objectStore('setlists').clear();
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await expect(page.locator('.empty-note')).toBeVisible();
  expect(await lue(page, 'enchorded', 'songs')).toEqual([]);
});

/* Kahden kirjaston yhdistäminen kuuluu varmuuskopion tuonnille, ei siirrolle. */
test('jos uudella nimellä on jo kirjasto, vanhaa ei kopioida sen päälle', async ({ page }) => {
  await page.goto('/manifest.webmanifest');
  await kylva(page, 'sanoittaja', { songs: [laulu({ id: 'vanha', title: 'Vanha laulu' })] }, { 'sanoittaja.lang': 'en' });
  await kylva(page, 'enchorded', { songs: [laulu({ id: 'uusi', title: 'Uusi laulu' })] });

  await page.goto('/');
  await expect(page.locator('.song-card .title')).toHaveText(['Uusi laulu']);
});

test('ilman vanhaa kantaa siirto ei luo sitä', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.empty-note')).toBeVisible();
  const nimet = await page.evaluate(async () =>
    'databases' in indexedDB ? (await indexedDB.databases()).map((d) => d.name) : null,
  );
  if (nimet) expect(nimet).not.toContain('sanoittaja');
});
