/**
 * Service workerin välimuistin siivous.
 *
 * Hashatut tiedostot eivät koskaan muutu, joten ilman siivousta jokainen
 * julkaisu jätti edellisen – myös ~500 kt:n nuottikirjaston – laitteelle.
 * Ja koska testiosoite on selaimelle sama alkuperä, siivous ei saa koskea
 * toisen kanavan välimuistiin: aiemmin aktivointi poisti kaikki muut.
 *
 * Nimenvaihtoa (sanoittaja → enchorded) edeltävä oman kanavan välimuisti
 * poistuu: alkuperä on sama, joten se jäisi muuten laitteelle pysyvästi.
 */
import { expect, test } from '@playwright/test';

test('siivous poistaa vanhat tiedostot, versiot ja vanhan nimen välimuistin mutta ei toisen kanavan välimuistia', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Toinen lataus kulkee workerin kautta, jolloin nykyiset tiedostot tallentuvat.
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  const tulos = await page.evaluate(async () => {
    const oma = await caches.open('enchorded-v3');
    const nykyiset = (await oma.keys()).map((r) => new URL(r.url).pathname).filter((p) => p.includes('/assets/'));
    await oma.put(new Request('./assets/vanha-abc123.js'), new Response('vanha'));
    await (await caches.open('enchorded-v2')).put(new Request('./'), new Response('vanha versio'));
    await (await caches.open('sanoittaja-v3')).put(new Request('./'), new Response('vanha nimi'));
    await (await caches.open('enchorded-beta-v3')).put(new Request('./beta/'), new Response('beta'));
    await (await caches.open('sanoittaja-beta-v3')).put(new Request('./beta/'), new Response('vanha beta'));

    const kanava = new MessageChannel();
    const vastaus = new Promise<{ poistettu: number }>((resolve) => {
      kanava.port1.onmessage = (e) => resolve(e.data);
    });
    navigator.serviceWorker.controller!.postMessage({ type: 'siivoa' }, [kanava.port2]);
    const { poistettu } = await vastaus;

    const jaljella = (await (await caches.open('enchorded-v3')).keys()).map((r) => new URL(r.url).pathname);
    return { nykyiset, poistettu, jaljella, valimuistit: (await caches.keys()).sort() };
  });

  expect(tulos.nykyiset.length).toBeGreaterThan(0);
  expect(tulos.poistettu).toBe(1);
  expect(tulos.jaljella.some((p) => p.endsWith('/assets/vanha-abc123.js'))).toBe(false);
  for (const polku of tulos.nykyiset) expect(tulos.jaljella).toContain(polku);
  // Betan välimuistit (myös vanhan nimen) jäävät: ne siivoaa betan oma worker.
  expect(tulos.valimuistit).toEqual(['enchorded-beta-v3', 'enchorded-v3', 'sanoittaja-beta-v3']);
});
