/**
 * Ensikäyttö: esimerkkilaulu tyhjään kirjastoon ja ohje kotiruudulle
 * asentamiseen.
 *
 * Uusi käyttäjä näki tyhjän listan eikä tiennyt mitä lehdellä voi olla, eikä
 * sitä että iPhonella sovellus kuuluu asentaa kotiruudulle.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { avaaLista, laulujenNimet } from './apu';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function tyhjaKirjasto(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('sanoittaja.lang', 'en'));
  await page.reload();
  await expect(page.locator('.empty-note')).toContainText('No songs yet.');
}

test('tyhjään kirjastoon voi lisätä esimerkkilaulun, joka avautuu editoriin', async ({ page }) => {
  await tyhjaKirjasto(page);
  await page.getByRole('button', { name: 'Add an example song' }).click();

  // Editori: intro sointurivinä kertausmerkkeineen, säkeistö ja kertosäe.
  await expect(page.locator('.lyrics .section')).toHaveCount(3);
  await expect(page.locator('.lyrics')).toContainText('Intro');
  await expect(page.locator('.lyrics')).toContainText('Chorus');
  const intro = (await page.locator('.bar-row').first().textContent())!.replace(/\s+/g, ' ');
  expect(intro).toMatch(/^\|: ?Am.*G ?:\|$/);

  await page.getByRole('button', { name: 'Songs' }).click();
  await expect(page.locator('.song-card')).toHaveCount(1);
  await expect.poll(() => laulujenNimet(page)).toEqual(['Shore Road']);
  // Tyhjän kirjaston painike katoaa kun lauluja on.
  await expect(page.getByRole('button', { name: 'Add an example song' })).toHaveCount(0);
});

test('työpöytäselaimessa ei asennusohjetta', async ({ page }) => {
  await avaaLista(page);
  await expect(page.getByRole('region', { name: 'Install Enchorded' })).toHaveCount(0);
});

test.describe('iPhone', () => {
  test.use({ userAgent: IPHONE });

  test('ohje näyttää vaiheet ja piilotus muistetaan', async ({ page }) => {
    await avaaLista(page);
    const ohje = page.getByRole('region', { name: 'Install Enchorded' });
    await expect(ohje).toBeVisible();

    await ohje.getByRole('button', { name: 'Show how' }).click();
    const lakana = page.getByRole('dialog', { name: 'Install Enchorded' });
    await expect(lakana.locator('.install-steps li')).toHaveCount(3);
    await expect(lakana).toContainText('Add to Home Screen');
    // Kotiruudun sovelluksella on oma tallennus: varoitus jo kirjoitetuista.
    await expect(lakana).toContainText('make a backup');
    await page.keyboard.press('Escape');
    await expect(lakana).toHaveCount(0);

    await ohje.getByRole('button', { name: 'Hide' }).click();
    await expect(ohje).toHaveCount(0);
    await page.reload();
    await page.waitForSelector('.song-card');
    await expect(page.getByRole('region', { name: 'Install Enchorded' })).toHaveCount(0);
  });

  test('asennetussa sovelluksessa ei ohjetta', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await avaaLista(page);
    await expect(page.locator('.song-card')).toHaveCount(1);
    await expect(page.getByRole('region', { name: 'Install Enchorded' })).toHaveCount(0);
  });
});

/* Chrome ja Android: selaimen oma asennusikkuna. Tapahtuma väärennetään,
   koska testiselain ei lähetä sitä luotettavasti. */
test('selaimen tarjoama asennus avataan ohjeen painikkeesta', async ({ page }) => {
  await avaaLista(page);
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    e.prompt = async () => {
      (window as unknown as { kehotettu: boolean }).kehotettu = true;
    };
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
  });
  const ohje = page.getByRole('region', { name: 'Install Enchorded' });
  await ohje.getByRole('button', { name: 'Install' }).click();
  await expect(ohje).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { kehotettu?: boolean }).kehotettu)).toBe(true);
});
