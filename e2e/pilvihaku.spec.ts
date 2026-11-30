import { expect, test, type Page } from '@playwright/test';
import {
  avaaLista,
  kirjauduDropboxiin,
  kirjastoToiminto,
  laulu,
  paketti,
  tallennettuLaulu,
  vaarennaPilvikopiot,
} from './apu';

/**
 * Pilvestä haettu kopio yhdistetään – se ei korvaa kirjastoa.
 *
 * Erän ydin on turvasääntö: vanhempi versio ei saa ylikirjoittaa uudempaa.
 * Juuri se mekanismi hävitti työtä kahdella laitteella.
 */

async function avaaPilvi(page: Page) {
  await kirjauduDropboxiin(page);
  await kirjastoToiminto(page, 'From cloud');
  await expect(page.getByRole('dialog', { name: 'Restore from cloud' })).toBeVisible();
}

/** Laulu «testi» muokattuna annettuun aikaan ja tekstiin. */
const versio = (text: string, updatedAt: number) =>
  laulu({ updatedAt, lines: [{ id: 'l1', text, chords: [] }] });

test('pilvestä haettu kopio listataan ja yhdistetään', async ({ page }) => {
  await vaarennaPilvikopiot(page, [
    { name: 'sanoittaja-varmuuskopio-2026-10-20-iPad-a3f1.json', sisalto: paketti(versio('iPadilta', 9)) },
  ]);
  await avaaLista(page, versio('puhelimesta', 5));
  await avaaPilvi(page);

  await expect(page.locator('.cloud-files button')).toHaveCount(1);
  await expect(page.locator('.cloud-file-name')).toContainText('iPad-a3f1');

  await page.locator('.cloud-files button').click();

  // Kopio on uudempi, joten se voittaa.
  await expect
    .poll(async () => JSON.parse(await tallennettuLaulu(page)).lines[0].text)
    .toBe('iPadilta');
});

/*
 * Koko erän ydin. Ilman turvasääntöä tuleva versio voittaisi aina, ja
 * puhelimessa myöhemmin tehty työ palautuisi vanhaan asuunsa.
 */
test('vanhempi kopio ei ylikirjoita uudempaa laulua', async ({ page }) => {
  await vaarennaPilvikopiot(page, [
    { name: 'sanoittaja-varmuuskopio-2026-10-20-iPad-a3f1.json', sisalto: paketti(versio('vanha iPadilta', 3)) },
  ]);
  await avaaLista(page, versio('uusi puhelimesta', 11));
  await avaaPilvi(page);

  await page.locator('.cloud-files button').click();

  // Status kertoo että jotain jätettiin tarkoituksella väliin.
  await expect(page.locator('.sheet .status').last()).toContainText('1');

  expect(JSON.parse(await tallennettuLaulu(page)).lines[0].text).toBe('uusi puhelimesta');
});

/*
 * Kirjautuminen voi olla voimassa ilman lukuoikeutta, koska vanha token ei saa
 * uusia lupia takautuvasti. Sen on näyttävä selvänä ohjeena eikä hiljaisena
 * epäonnistumisena.
 */
test('puuttuva lukuoikeus kerrotaan selvästi', async ({ page }) => {
  await vaarennaPilvikopiot(page, [], 403);
  await avaaLista(page);
  await avaaPilvi(page);


  await expect(page.locator('.sheet .status').last()).toContainText('Kirjaudu uudelleen');
  await expect(page.locator('.cloud-files')).toHaveCount(0);
});

/*
 * Sovelluksen nimi vaihtui (Sanoittaja → Enchorded), ja varmuuskopioiden
 * tiedostonimi sen mukana. Pilvessä on jo kopioita vanhalla nimellä, ja haku
 * listaa kopiot nimen alun perusteella: vanhat eivät saa kadota listalta.
 */
test('pilvihaku listaa kopiot sekä nykyisellä että aiemmalla nimellä', async ({ page }) => {
  await vaarennaPilvikopiot(page, [
    {
      name: 'sanoittaja-varmuuskopio-2026-10-20-iPad-a3f1.json',
      sisalto: paketti(versio('vanha nimi', 3)),
      modifiedAt: Date.parse('2026-10-20T10:00:00Z'),
    },
    {
      name: 'enchorded-varmuuskopio-2026-11-27-iPad-a3f1.json',
      sisalto: paketti(versio('uusi nimi', 9)),
      modifiedAt: Date.parse('2026-11-27T10:00:00Z'),
    },
    { name: 'muistiinpanot.json', sisalto: '{}' },
  ]);
  await avaaLista(page, versio('puhelimesta', 1));
  await avaaPilvi(page);

  // Uusin ensin; muu tiedosto jää pois.
  await expect(page.locator('.cloud-file-name')).toHaveCount(2);
  await expect(page.locator('.cloud-file-name').first()).toContainText('2026-11-27');
  await expect(page.locator('.cloud-file-name').last()).toContainText('2026-10-20');
});

/*
 * Palautus pilvestä oli vientilakanan alalaidassa «Pilveen»-painikkeen takana,
 * eikä käyttäjä löytänyt sitä uudelleenasennuksen jälkeen – juuri silloin kun
 * sitä tarvitaan. Nyt se on palautuksen rivillä, ja kopiot listataan heti.
 */
test('pilvestä palautus on omana painikkeenaan ja listaa kopiot heti', async ({ page }) => {
  await vaarennaPilvikopiot(page, [
    { name: 'enchorded-varmuuskopio-2026-11-27-iPad-a3f1.json', sisalto: paketti(versio('iPadilta', 9)) },
  ]);
  await avaaLista(page, versio('puhelimesta', 1));
  await kirjauduDropboxiin(page);
  await page.getByLabel('Settings').click();

  const palautus = page.getByRole('group', { name: 'Restore' });
  await expect(palautus.getByRole('button')).toHaveText(['From file', 'From cloud']);
  const vienti = page.getByRole('group', { name: 'Back up' });
  await expect(vienti.getByRole('button')).toHaveText(['To file', 'To cloud']);

  await palautus.getByRole('button', { name: 'From cloud' }).click();
  await expect(page.locator('.cloud-file-name')).toHaveCount(1);
  // Palautuslakanassa ei ole vientiä, eikä vientilakanassa palautusta.
  await expect(page.getByRole('button', { name: 'Back up to Dropbox' })).toHaveCount(0);
  await page.getByRole('dialog', { name: 'Restore from cloud' }).getByRole('button', { name: 'Close' }).click();
  await kirjastoToiminto(page, 'To cloud');
  await expect(page.getByRole('dialog', { name: 'Back up to cloud' })).toBeVisible();
  await expect(page.locator('.cloud-files')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Refresh list' })).toHaveCount(0);
});

test('kirjautumaton näkee palautuksessa kirjautumispainikkeen eikä ohjausta pois', async ({ page }) => {
  await avaaLista(page, versio('puhelimesta', 1));
  await kirjastoToiminto(page, 'From cloud');
  const lakana = page.getByRole('dialog', { name: 'Restore from cloud' });
  await expect(lakana.getByRole('button', { name: 'Sign in to Dropbox' })).toBeVisible();
  // Ei uudelleenohjausta Dropboxiin ilman napautusta.
  expect(new URL(page.url()).hostname).toBe('127.0.0.1');
});
