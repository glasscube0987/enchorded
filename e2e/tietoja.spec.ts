/**
 * Versio ja muutosloki asetusten Tietoja-osiossa.
 *
 * Palautteesta ja kaatumisesta täytyy tietää mikä julkaisu oli kyseessä, ja
 * beta-käyttäjän täytyy nähdä mitä uutta kokeiltavaa on.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { avaaLista } from './apu';

const versio = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;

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
