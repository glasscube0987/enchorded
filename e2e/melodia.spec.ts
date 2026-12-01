/**
 * Melodiarivi: lyhyt pätkä nuotteina laululapulla.
 *
 * Syöttö on kosketin ja valinta viivastolta. Kirjasto (abcjs) ottaa
 * napautukset koko viivaston SVG:ltä ja etsii lähimmän nuotin itse, joten
 * testi napauttaa koordinaatteihin kuten sormi – nuottielementin
 * klikkaaminen suoraan ohittaisi juuri sen polun jota käyttäjä kulkee.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { avaaLaulu, laulu, tallennettuLaulu, vaakaYlivuoto } from './apu';
import type { Melody } from '../src/lib/types';

const riffi = (muut: Partial<Melody> = {}): Melody => ({
  meter: '4/4',
  notes: [
    { midi: 69, len: 4 },
    { midi: 72, len: 4 },
    { midi: 76, len: 4 },
    { midi: 72, len: 4 },
  ],
  ...muut,
});

const melodiaLaulu = (melody: Melody = riffi()) =>
  laulu({
    lines: [
      { id: 'm1', text: '', chords: [], section: { kind: 'intro' }, melody },
      ...laulu().lines,
    ],
  });

async function melodia(page: Page, lineId = 'm1'): Promise<Melody> {
  const song = JSON.parse(await tallennettuLaulu(page));
  return song.lines.find((l: { id: string }) => l.id === lineId).melody;
}

/**
 * Napauttaa ensimmäisen tahdin n:ttä nuottikuvaa sen keskeltä, viivastolta
 * tai tabista. Tabin numerot eivät ole DOMissa nuottijärjestyksessä, joten
 * kuva valitaan kirjaston tahti- ja nuottiluokista.
 */
async function napautaNuottia(page: Page, n: number, tabista = false): Promise<void> {
  const laji = tabista ? '.abcjs-tabNumber' : '.abcjs-note:not(.abcjs-tabNumber)';
  const kuva = page.locator(`.melody-edit-staff ${laji}.abcjs-m0.abcjs-n${n}`).first();
  const box = (await kuva.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

test('rivi muuttuu melodiaksi ja koskettimella syötetyt nuotit tallentuvat', async ({ page }) => {
  await avaaLaulu(page);
  await page.getByLabel('Line settings').nth(3).click();
  const rivilakana = page.getByRole('dialog', { name: 'Line' });
  await rivilakana.getByRole('button', { name: 'Melody', exact: true }).click();
  await rivilakana.getByRole('button', { name: 'Save', exact: true }).click();

  // Melodialakana avautuu heti, kuten tahtinäkymä sointuriville.
  const lakana = page.getByRole('dialog', { name: 'Melody' });
  await expect(lakana).toBeVisible();
  await lakana.getByRole('button', { name: 'A4', exact: true }).click();
  await lakana.getByRole('button', { name: 'Eighth note' }).click();
  await lakana.getByRole('button', { name: 'C5', exact: true }).click();
  await lakana.getByRole('button', { name: 'E5', exact: true }).click();
  // Viivastolle piirtyi kolme nuottia.
  await expect(lakana.locator('.melody-edit-staff .abcjs-note')).toHaveCount(3);
  await lakana.getByRole('button', { name: 'Save', exact: true }).click();

  await expect
    .poll(async () => melodia(page, 'l4'))
    .toEqual({
      meter: '4/4',
      notes: [
        { midi: 69, len: 4 },
        { midi: 72, len: 2 },
        { midi: 76, len: 2 },
      ],
    });
  // Sanat jäivät talteen piiloon, kuten sointurivissä.
  expect(JSON.parse(await tallennettuLaulu(page)).lines[3].text).toBe('aamu tulee kohta');
  // Editorin rivi näyttää nuottikuvan.
  await expect(page.locator('.melody-row svg')).toHaveCount(1);
});

test('viivastolta valittu nuotti vaihtuu koskettimella ja kestolla', async ({ page }) => {
  await avaaLaulu(page, melodiaLaulu());
  await page.locator('.melody-row').click();
  const lakana = page.getByRole('dialog', { name: 'Melody' });
  await expect(lakana.locator('.melody-edit-staff svg')).toBeVisible();

  await napautaNuottia(page, 1);
  // Valittu nuotti korostuu.
  await expect(lakana.locator('.melody-edit-staff .valittu').first()).toBeVisible();
  await lakana.getByRole('button', { name: 'D5', exact: true }).click();
  await lakana.getByRole('button', { name: 'Half note' }).click();
  await lakana.getByRole('button', { name: 'Repeat starts in this bar' }).click();
  await lakana.getByRole('button', { name: 'Save', exact: true }).click();

  await expect
    .poll(async () => (await melodia(page)).notes)
    .toEqual([
      { midi: 69, len: 4 },
      { midi: 74, len: 8, repeat: 'start' },
      { midi: 76, len: 4 },
      { midi: 72, len: 4 },
    ]);
});

/* Tabin kanssa kirjasto ilmoittaa nuottien tekstikohdat siirtyneinä, ja
   kohtaan perustuva valinta osui nuottien väliin. */
test('valinta toimii tabin kanssa viivastolta ja tabin numerosta', async ({ page }) => {
  await avaaLaulu(page, melodiaLaulu(riffi({ tab: true })));
  await page.locator('.melody-row').click();
  const lakana = page.getByRole('dialog', { name: 'Melody' });
  await expect(lakana.locator('.melody-edit-staff svg')).toBeVisible();

  await napautaNuottia(page, 2);
  await lakana.getByRole('button', { name: 'G4', exact: true }).click();
  await napautaNuottia(page, 3, true);
  await expect(lakana.locator('.melody-edit-staff .abcjs-tabNumber.valittu')).toHaveCount(1);
  await lakana.getByRole('button', { name: 'D5', exact: true }).click();
  await lakana.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await melodia(page)).notes.map((n) => n.midi)).toEqual([69, 72, 67, 74]);
});

/* Tauolla ei ole tabissa kuvaa, joten järjestysnumero tauon jälkeen osuisi
   tabissa seuraavaan nuottiin. E5 on avoin e-kieli, C5 h-kielen 1. nauha. */
test('tauon jälkeen korostus osuu oikeaan tabin numeroon', async ({ page }) => {
  const notes = [
    { midi: 69, len: 4 },
    { midi: null, len: 4 },
    { midi: 76, len: 4 },
    { midi: 72, len: 4 },
  ];
  await avaaLaulu(page, melodiaLaulu(riffi({ tab: true, notes })));
  await page.locator('.melody-row').click();
  const lakana = page.getByRole('dialog', { name: 'Melody' });
  await expect(lakana.locator('.melody-edit-staff svg')).toBeVisible();
  await napautaNuottia(page, 2);
  const korostettu = lakana.locator('.melody-edit-staff .abcjs-tabNumber.valittu');
  await expect(korostettu).toHaveCount(1);
  await expect(korostettu).toHaveText('0');
});

test('sointu asetetaan valitulle nuotille ja kulkee transponoinnissa', async ({ page }) => {
  await avaaLaulu(page, melodiaLaulu());
  await page.locator('.melody-row').click();
  const lakana = page.getByRole('dialog', { name: 'Melody' });
  await expect(lakana.locator('.melody-edit-staff svg')).toBeVisible();

  await napautaNuottia(page, 1);
  // Laulun omat soinnut ovat pikavalintoina.
  await lakana.getByRole('button', { name: 'C', exact: true }).click();
  await expect(lakana.locator('.melody-edit-staff .abcjs-chord')).toHaveText('C');
  await lakana.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await melodia(page)).notes[1].chord).toBe('C');

  await page.getByRole('button', { name: 'Up a semitone' }).click();
  await expect.poll(async () => (await melodia(page)).notes[1].chord).toBe('C#');

  await page.getByRole('button', { name: 'Live', exact: true }).click();
  // Kirjasto piirtää ristin nuottikuvan merkkinä.
  await expect(page.locator('.live .sheet-melody .abcjs-chord')).toHaveText('C♯');
});

test('poisto ilman valintaa poistaa viimeisen, valittuna valitun', async ({ page }) => {
  await avaaLaulu(page, melodiaLaulu());
  await page.locator('.melody-row').click();
  const lakana = page.getByRole('dialog', { name: 'Melody' });
  await expect(lakana.locator('.melody-edit-staff svg')).toBeVisible();
  await lakana.getByRole('button', { name: 'Delete note' }).click();
  await napautaNuottia(page, 0);
  await lakana.getByRole('button', { name: 'Delete note' }).click();
  await lakana.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await melodia(page)).notes.map((n) => n.midi)).toEqual([72, 76]);
});

/* Sävellaji on laulussa yhdessä paikassa: melodia seuraa transponointia. */
test('transponointi siirtää melodian', async ({ page }) => {
  await avaaLaulu(page, melodiaLaulu());
  await page.getByRole('button', { name: 'Up a semitone' }).click();
  await expect.poll(async () => (await melodia(page)).notes.map((n) => n.midi)).toEqual([70, 73, 77, 73]);
});

test('live-tila näyttää nuottikuvan ja tabin', async ({ page }) => {
  await avaaLaulu(page, melodiaLaulu(riffi({ tab: true })));
  await page.getByRole('button', { name: 'Live', exact: true }).click();
  const melodiarivi = page.locator('.live .sheet-melody');
  await expect(melodiarivi.locator('svg')).toBeVisible();
  // Kitaratabin numerot neljälle nuotille.
  await expect(melodiarivi.locator('.abcjs-tab-number')).toHaveCount(4);
});

/*
 * Tulostelehti on editorissa `display: none`, eikä kirjasto voi mitata
 * piilotettua elementtiä. Nuottikuva piirretään siksi ruudun ulkopuolella:
 * tulosteessa sillä on oltava mitat.
 */
test('tulosteessa melodialla on nuottikuva', async ({ page }) => {
  await avaaLaulu(page, melodiaLaulu());
  await expect(page.locator('.melody-row svg')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  const kuva = page.locator('.song-sheet .sheet-melody svg');
  await expect(kuva).toBeVisible();
  const box = (await kuva.boundingBox())!;
  expect(box.width).toBeGreaterThan(100);
  expect(box.height).toBeGreaterThan(20);
});

test.describe('ilman nuottikirjastoa', () => {
  // Service worker ohittaisi reitityksen, joten se pidetään poissa.
  test.use({ serviceWorkers: 'block' });

  /* Lavalla ilman verkkoa kirjasto voi puuttua. Tyhjä rivi kesken keikan olisi
     pahin vaihtoehto, joten melodia näkyy sävelniminä. */
  test('melodia näkyy sävelniminä', async ({ page }) => {
    await page.route('**/assets/abcjs-*.js', (route) => route.abort());
    await avaaLaulu(page, melodiaLaulu());
    await expect(page.locator('.melody-row .melody-text')).toHaveText('A C E C');
    await expect(page.locator('.melody-row svg')).toHaveCount(0);
  });
});

test('melodialakana ei levitä sivua puhelimella', async ({ page }) => {
  await avaaLaulu(page, melodiaLaulu(riffi({ tab: true })));
  await page.locator('.melody-row').click();
  await expect(page.locator('.melody-edit-staff svg')).toBeVisible();
  expect(await vaakaYlivuoto(page)).toBe(0);
  // Koskettimiston kaikki valkoiset koskettimet mahtuvat ruudulle.
  const koskettimet = page.locator('.keyboard .key.white');
  await expect(koskettimet).toHaveCount(11);
  const viimeinen = (await koskettimet.last().boundingBox())!;
  expect(viimeinen.x + viimeinen.width).toBeLessThanOrEqual(393);
});
