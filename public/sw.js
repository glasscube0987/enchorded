/*
 * Service worker: sovelluskuori välimuistiin, jotta äppi käynnistyy offline.
 * Navigointi verkosta ensin (tuoreet versiot), Viten hashatut assetit
 * välimuistista (nimi vaihtuu kun sisältö muuttuu), muut samasta originista
 * välimuistista mutta taustalla revalidoiden.
 *
 * Build korvaa kaksi paikkamerkkiä (`vite.config.ts`, `swTiedostot`):
 * kanavan etuliitteen ja julkaisun tiedostolistan.
 */

/*
 * Kanava erottaa oikean sovelluksen ja testiosoitteen välimuistit. Ne ovat
 * selaimelle sama alkuperä, ja ennen etuliitettä aktivointi poisti *kaikki*
 * muut välimuistit – myös toisen kanavan.
 */
const ETULIITE = '__ETULIITE__';

/*
 * Versio nousee kun välimuistissa voi olla vanhentunutta, jota ei muuten
 * korvattaisi: v3 tyhjensi vanhan kuvakkeen, joka jäi tarjolle uuden
 * julkaisun jälkeen. Aktivoituessa saman kanavan muut versiot poistetaan.
 * Kuvakkeet eivät ole kuoressa: niiden osoitteissa on versio
 * (scripts/kuvakkeet.mjs), ja ne tallentuvat käytettäessä.
 */
const CACHE = `${ETULIITE}-v3`;
const OMA_VERSIO = new RegExp(`^${ETULIITE}-v\\d+$`);
/*
 * Nimenvaihtoa (sanoittaja → enchorded) edeltävät saman kanavan välimuistit.
 * Alkuperä on sama, joten ne jäisivät muuten laitteelle pysyvästi.
 */
const VANHA_ETULIITE = '__VANHA_ETULIITE__';
const VANHA_VERSIO = new RegExp(`^${VANHA_ETULIITE}-v\\d+$`);
const KUORI = ['./', './manifest.webmanifest'];

/*
 * Julkaisun tiedostot (`assets/…`). Hashatut tiedostot eivät koskaan muutu,
 * joten ilman siivousta jokainen julkaisu jätti edellisen – myös ~500 kt:n
 * nuottikirjaston – laitteelle.
 */
const TIEDOSTOT = /*__TIEDOSTOT__*/ [];

/*
 * Vite kirjoittaa buildatut assetit assets/-kansioon sisältöhashatulla nimellä,
 * joten tiedoston sisältö ei voi muuttua saman nimen alla. Ne kelpaavat
 * välimuistista sellaisenaan; kaikki muu voi muuttua nimeään vaihtamatta.
 */
const hashattuAssetti = (url) => url.pathname.includes('/assets/');

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(KUORI)));
  self.skipWaiting();
});

/**
 * Poistaa saman kanavan vanhat välimuistiversiot ja tiedostot, jotka eivät
 * kuulu tähän julkaisuun. Toisen kanavan välimuistiin ei kosketa.
 */
async function siivoa() {
  const avaimet = await caches.keys();
  await Promise.all(
    avaimet.filter((k) => k !== CACHE && (OMA_VERSIO.test(k) || VANHA_VERSIO.test(k))).map((k) => caches.delete(k)),
  );
  // Tyhjä lista (build ei kirjoittanut sitä) ei saa tyhjentää välimuistia.
  if (TIEDOSTOT.length === 0) return 0;
  const cache = await caches.open(CACHE);
  const nykyiset = new Set(TIEDOSTOT.map((t) => new URL(t, self.registration.scope).pathname));
  const vanhat = (await cache.keys()).filter((req) => {
    const polku = new URL(req.url).pathname;
    return hashattuAssetti(new URL(req.url)) && !nykyiset.has(polku);
  });
  await Promise.all(vanhat.map((req) => cache.delete(req)));
  return vanhat.length;
}

self.addEventListener('activate', (event) => {
  event.waitUntil(siivoa());
  self.clients.claim();
});

/* Sama siivous pyynnöstä: selaintesti ajaa sen ilman uutta julkaisua. */
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'siivoa') return;
  event.waitUntil(siivoa().then((poistettu) => event.ports[0]?.postMessage({ poistettu })));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(verkostaEnsin(event));
    return;
  }

  event.respondWith(hashattuAssetti(url) ? valimuististaEnsin(event) : revalidoiTaustalla(event));
});

function verkostaEnsin(event) {
  return fetch(event.request)
    .then((res) => {
      if (res.ok) event.waitUntil(caches.open(CACHE).then((cache) => cache.put('./', res.clone())));
      return res;
    })
    .catch(() => caches.match('./'));
}

function valimuististaEnsin(event) {
  return caches.open(CACHE).then((cache) =>
    cache.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((res) => {
          if (res.ok) event.waitUntil(cache.put(event.request, res.clone()));
          return res;
        }),
    ),
  );
}

function revalidoiTaustalla(event) {
  return caches.open(CACHE).then((cache) =>
    cache.match(event.request).then((cached) => {
      const verkko = fetch(event.request).then((res) => {
        if (res.ok) return cache.put(event.request, res.clone()).then(() => res);
        return res;
      });
      /*
       * Revalidointi jatkuu vaikka vastaus tarjottiin välimuistista, joten
       * waitUntil pitää workerin hengissä kunnes uusi versio on tallennettu.
       * Offline-tilassa haku kaatuu odotetusti, eikä se saa kaataa waitUntilia.
       */
      event.waitUntil(verkko.catch(() => {}));
      return cached || verkko;
    }),
  );
}
