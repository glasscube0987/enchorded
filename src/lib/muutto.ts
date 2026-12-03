/**
 * Kertaluonteinen siirto nimenvaihdon yli (`sanoittaja` → `enchorded`).
 *
 * Sovellus jäi GitHub Pagesiin, joten osoitteen polku vaihtui mutta alkuperä
 * (`glasscube0987.github.io`) ei: laitteella oleva kirjasto on yhä saatavilla,
 * vain vanhalla kannan nimellä ja vanhoilla avaimilla. Ilman siirtoa
 * päivittynyt sovellus olisi näyttänyt tyhjän kirjaston.
 *
 * Kolme sääntöä:
 * - **Vanhaa ei poisteta.** Siirto vain kopioi, joten se ei voi hävittää
 *   mitään; vanha kanta jää varaksi.
 * - **Vain tyhjään.** Jos uudessa kannassa on jo lauluja tai settejä, mitään ei
 *   kopioida – kahden kirjaston yhdistäminen kuuluu varmuuskopion tuonnille.
 * - **Kerran.** Merkki `avain('muutto')` estää toistuvan ajon.
 *
 * iPhonen kotiruudulle asennetulla sovelluksella on oma tallennuksensa, joten
 * uudesta osoitteesta asennettu ei näe vanhaa kantaa lainkaan; siellä
 * kirjasto palautetaan varmuuskopiosta.
 *
 * Selain-API:t (IndexedDB, localStorage), joten oma moduulinsa. Voidaan
 * poistaa kun yksikään laite ei enää aja nimenvaihtoa edeltävää versiota –
 * viimeistään natiivikuoren myötä.
 */
import { kirjoitaRaakana, onTyhjaKanta, VARASTOT, type Varasto } from './db';
import { avain, VANHA_ETULIITE, VANHA_KANTA } from './nimiavaruus';

const MERKKI = avain('muutto');

/**
 * Vanhat avaimet ja niiden uudet nimet; vain ne, joita uudessa nimiavaruudessa
 * ei vielä ole. Puhdas, jotta sääntö on testattavissa ilman selainta.
 */
export function avainSiirrot(vanhat: string[], onJo: (avain: string) => boolean): [string, string][] {
  return vanhat
    .filter((k) => k.startsWith(VANHA_ETULIITE))
    .map((k): [string, string] => [k, avain(k.slice(VANHA_ETULIITE.length))])
    .filter(([, uusi]) => !onJo(uusi));
}

function siirraAvaimet(): void {
  const vanhat: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k) vanhat.push(k);
  }
  for (const [vanha, uusi] of avainSiirrot(vanhat, (k) => localStorage.getItem(k) !== null)) {
    localStorage.setItem(uusi, localStorage.getItem(vanha)!);
  }
}

/**
 * Vanha kanta, jos se on olemassa. Avaus ilman versiota loisi puuttuvan kannan,
 * joten luonti perutaan: `indexedDB.databases()` puuttuu osasta selaimia.
 */
function avaaVanha(): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    let puuttui = false;
    const req = indexedDB.open(VANHA_KANTA);
    req.onupgradeneeded = (e) => {
      if (e.oldVersion === 0) {
        puuttui = true;
        req.transaction?.abort();
      }
    };
    req.onsuccess = () => resolve(req.result);
    // Perutun luonnin virhe on odotettu: kanta puuttui, ei kaatuminen.
    req.onerror = () => (puuttui ? resolve(null) : reject(req.error));
  });
}

function lueKaikki(db: IDBDatabase): Promise<Partial<Record<Varasto, unknown[]>>> {
  const olemassa = VARASTOT.filter((v) => db.objectStoreNames.contains(v));
  if (olemassa.length === 0) return Promise.resolve({});
  const tx = db.transaction(olemassa);
  return Promise.all(
    olemassa.map(
      (v) =>
        new Promise<[Varasto, unknown[]]>((resolve, reject) => {
          const req = tx.objectStore(v).getAll();
          req.onsuccess = () => resolve([v, req.result]);
          req.onerror = () => reject(req.error);
        }),
    ),
  ).then((parit) => Object.fromEntries(parit));
}

/** Ajetaan käynnistyksessä ennen kuin asetuksia luetaan tai kirjasto piirretään. */
export async function siirraVanhaNimi(): Promise<void> {
  if (localStorage.getItem(MERKKI)) return;
  siirraAvaimet();

  const vanha = await avaaVanha();
  if (vanha) {
    try {
      if (await onTyhjaKanta()) {
        const rivit = await lueKaikki(vanha);
        await kirjoitaRaakana(rivit);
      }
    } finally {
      // Auki jäänyt yhteys estäisi vanhan nimen sovellusta päivittämästä kantaansa.
      vanha.close();
    }
  }
  localStorage.setItem(MERKKI, '1');
}
