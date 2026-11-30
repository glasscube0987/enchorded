/**
 * Varmuuskopion palautus tiedostosta.
 *
 * Uudelleenasennetulla iPhonella Dropboxissa oleva varmuuskopio näkyi
 * valitsimessa mutta oli harmaana, eikä kirjastoa saanut takaisin: valitsimen
 * `accept="application/json"` vertautui tyyppiin jonka Dropbox ilmoitti, ja se
 * ei ollut sama. Playwrightin `setInputFiles` ohittaa rajauksen, joten rajausta
 * ei voi testata valitsemalla – se tarkistetaan suoraan elementistä.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function avaa(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('sanoittaja.lang', 'en'));
  await page.reload();
}

const paketti = JSON.stringify({
  app: 'sanoittaja',
  version: 2,
  exportedAt: 1,
  songs: [
    {
      id: 'pilvesta',
      title: 'Dropboxista palautettu',
      songKey: 'C',
      lines: [{ id: 'l1', text: 'rivi', chords: [] }],
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  recordings: [],
  setlists: [],
  annotations: [],
});

test('palautuksen valitsin ei rajaa tiedostotyyppiä', async ({ page }) => {
  await avaa(page);
  const valitsin = page.locator('input[type="file"]');
  await expect(valitsin).toHaveCount(1);
  expect(await valitsin.getAttribute('accept')).toBeNull();
});

/* Tiedostopalvelu voi ilmoittaa tyypiksi mitä tahansa; tuonti katsoo sisältöä. */
test('varmuuskopio palautuu vaikka tyyppi on yleinen', async ({ page }) => {
  await avaa(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'enchorded-varmuuskopio-2026-11-28-iPhone.json',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(paketti),
  });
  await expect(page.locator('.song-card .title')).toHaveText('Dropboxista palautettu');
});

test('väärästä tiedostosta tulee selvä virhe eikä jäsentimen viesti', async ({ page }) => {
  await avaa(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'kuva.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]),
  });
  await expect(page.locator('main .status').last()).toContainText('Tiedosto ei ole Enchorded-varmuuskopio');
  await expect(page.locator('.song-card')).toHaveCount(0);
});
