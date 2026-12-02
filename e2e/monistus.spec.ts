/**
 * Laulun monistus: kopio sanoineen, sointuineen ja merkintöineen.
 *
 * Merkinnät kuuluvat riviin tunnuksella, joten kopion merkintöjen on
 * osoitettava kopion riveihin – muuten ne eivät piirtyisi kopioon, ja
 * alkuperäisen rivin poisto veisi ne mukanaan.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { avaaLaulu, DB_VERSION, laulujenNimet } from './apu';

interface Rivi {
  id: string;
  songId?: string;
  lineId?: string;
  title?: string;
  lines?: { id: string }[];
}

function kaikki(page: Page, store: 'songs' | 'annotations'): Promise<Rivi[]> {
  return page.evaluate(
    ({ store, versio }) =>
      new Promise<Rivi[]>((resolve, reject) => {
        const req = indexedDB.open('sanoittaja', versio);
        req.onsuccess = () => {
          const all = req.result.transaction(store).objectStore(store).getAll();
          all.onsuccess = () => resolve(all.result as Rivi[]);
          all.onerror = () => reject(all.error);
        };
        req.onerror = () => reject(req.error);
      }),
    { store, versio: DB_VERSION },
  );
}

test('monistettu laulu avautuu kopiona ja saa merkinnät omille riveilleen', async ({ page }) => {
  await avaaLaulu(page);
  await page.evaluate(
    (versio) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('sanoittaja', versio);
        req.onsuccess = () => {
          const tx = req.result.transaction('annotations', 'readwrite');
          tx.objectStore('annotations').put({
            id: 'v1',
            songId: 'testi',
            lineId: 'l3',
            kind: 'stroke',
            unit: 'em',
            color: '#e0524f',
            width: 0.08,
            points: [1, 0.5, 4, 0.5],
            createdAt: 1,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      }),
    DB_VERSION,
  );

  await page.getByRole('button', { name: 'Duplicate song' }).click();
  const vahvistus = page.getByRole('alertdialog', { name: 'Duplicate “Kuu valaisee”?' });
  await expect(vahvistus).toContainText('Recordings stay with the original');
  await vahvistus.getByRole('button', { name: 'Make a copy' }).click();

  // Kopio on auki editorissa.
  await expect(page.locator('.title-row input').first()).toHaveValue('Kuu valaisee (copy)');
  await expect(page.locator('.lyrics .section')).toHaveCount(3);

  await expect.poll(async () => (await laulujenNimet(page)).sort()).toEqual(['Kuu valaisee', 'Kuu valaisee (copy)']);
  const laulut = await kaikki(page, 'songs');
  const kopio = laulut.find((s) => s.title === 'Kuu valaisee (copy)')!;
  expect(kopio.id).not.toBe('testi');
  const kopionRivit = new Set(kopio.lines!.map((l) => l.id));
  expect([...kopionRivit].some((id) => ['l1', 'l2', 'l3', 'l4', 'l5'].includes(id))).toBe(false);

  await expect.poll(async () => (await kaikki(page, 'annotations')).length).toBe(2);
  const merkinnat = await kaikki(page, 'annotations');
  const alkuperainen = merkinnat.find((m) => m.id === 'v1')!;
  expect(alkuperainen).toMatchObject({ songId: 'testi', lineId: 'l3' });
  const kopioitu = merkinnat.find((m) => m.id !== 'v1')!;
  expect(kopioitu.songId).toBe(kopio.id);
  // Kopioidun laulun kolmas rivi, kuten alkuperäisessä l3.
  expect(kopioitu.lineId).toBe(kopio.lines![2].id);

  // Kopion lehdelle merkintä piirtyy (tuloste on sama lehti).
  await expect(page.locator('.song-sheet svg.annot path')).toHaveCount(1);
});

test('peruutus ei monista', async ({ page }) => {
  await avaaLaulu(page);
  await page.getByRole('button', { name: 'Duplicate song' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(await laulujenNimet(page)).toEqual(['Kuu valaisee']);
});
