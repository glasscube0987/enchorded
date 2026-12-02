/**
 * Versio ja muutosloki asetusten Tietoja-osiossa.
 *
 * Palautteesta ja kaatumisesta täytyy tietää mikä julkaisu oli kyseessä, ja
 * beta-käyttäjän täytyy nähdä mitä uutta kokeiltavaa on.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { avaaLista, DB_VERSION } from './apu';

const versio = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;

/* Palauteosoite luetaan lähteestä: tyhjänä painikkeen kuuluu olla piilossa,
   asetettuna linkin on vietävä siihen. Testi seuraa vakiota kumpaankin suuntaan. */
const osoite = /export const PALAUTE_OSOITE = '([^']*)'/.exec(readFileSync('src/lib/palaute.ts', 'utf8'))![1];

function tarkistaPalaute(linkki: ReturnType<Page['getByRole']>, aihe: string) {
  return async () => {
    if (!osoite) {
      await expect(linkki).toHaveCount(0);
      return;
    }
    const href = (await linkki.getAttribute('href'))!;
    const url = new URL(href);
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe(osoite);
    expect(url.searchParams.get('subject')).toBe(aihe);
    expect(url.searchParams.get('body')).toContain(`Enchorded ${versio}`);
  };
}

test('asetuksissa näkyy versio ja muutosloki käyttäjän kielellä', async ({ page }) => {
  await avaaLista(page);
  await page.getByLabel('Settings').click();
  const asetukset = page.getByRole('dialog', { name: 'Settings' });
  await expect(asetukset.getByText(`Version ${versio}`, { exact: true })).toBeVisible();
  // Tuotantobuildissa ei testiversion merkintää.
  await expect(asetukset.getByText('Test version')).toHaveCount(0);

  await asetukset.getByRole('button', { name: 'What’s new' }).click();
  const loki = page.getByRole('dialog', { name: 'What’s new' });
  await expect(loki).toBeVisible();
  await expect(loki.locator('.changelog-version').first()).toContainText(versio);
  await expect(loki.getByText('Songs can be duplicated.')).toBeVisible();

  // Esc sulkee vain muutoslokin; asetukset jäävät auki.
  await page.keyboard.press('Escape');
  await expect(loki).toHaveCount(0);
  await expect(asetukset).toBeVisible();

  /* Taustan napautus sulkee muutoslokin muttei asetuksia. Loki on ruutua
     korkeampi eikä sen taustaa näy, joten napautus lähetetään taustalle
     suoraan: kysymys on siitä, kupliiko se asetusten taustaan. */
  await asetukset.getByRole('button', { name: 'What’s new' }).click();
  await page.locator('.overlay:has(> .changelog-sheet)').dispatchEvent('click');
  await expect(page.getByRole('dialog', { name: 'What’s new' })).toHaveCount(0);
  await expect(asetukset).toBeVisible();
});

test('muutosloki seuraa kieltä', async ({ page }) => {
  await avaaLista(page);
  await page.getByLabel('Settings').click();
  await page.getByRole('button', { name: 'Suomi' }).click();
  await page.getByRole('button', { name: 'Mitä uutta' }).click();
  await expect(page.getByRole('dialog', { name: 'Mitä uutta' }).getByText('Laulun voi monistaa.')).toBeVisible();
});

test('palautelinkki asetuksissa ja kaatumisnäkymässä vain kun osoite on asetettu', async ({ page }) => {
  await avaaLista(page);
  await page.getByLabel('Settings').click();
  const asetukset = page.getByRole('dialog', { name: 'Settings' });
  await tarkistaPalaute(asetukset.getByRole('link', { name: 'Send feedback' }), `Enchorded ${versio} feedback`)();
  await page.keyboard.press('Escape');

  // Rikkinäinen tietue kaataa listan (sama keino kuin laatu.spec.ts:ssä).
  await page.evaluate(
    (v) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('sanoittaja', v);
        req.onsuccess = () => {
          const tx = req.result.transaction('songs', 'readwrite');
          tx.objectStore('songs').put({ id: 'rikki', title: 'Rikki', songKey: '', createdAt: 1, updatedAt: 9 });
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      }),
    DB_VERSION,
  );
  await page.reload();
  const nakyma = page.getByRole('alert');
  await expect(nakyma).toContainText('Something went wrong');
  await tarkistaPalaute(nakyma.getByRole('link', { name: 'Send feedback' }), `Enchorded ${versio} crashed`)();
});
