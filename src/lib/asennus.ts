/**
 * Kotiruudulle asentaminen. Selain-API:t (näyttötila, `beforeinstallprompt`,
 * localStorage) omassa moduulissaan: natiivikuoressa sovellus on aina
 * asennettu, eikä mitään tästä tarvita.
 *
 * Asennettuna sovellus toimii ilman verkkoa ja koko näytöllä, ja iOS:llä
 * vain asennettu sovellus säilyttää kannan varmasti: Safari voi tyhjentää
 * selaimessa käytetyn sivuston tallennuksen viikon käyttämättömyyden jälkeen.
 */
import { avain } from './nimiavaruus';

const SULJETTU = avain('installHint');

export type Alusta = 'ios' | 'android' | 'muu';

/**
 * Alusta ohjetta varten. iPadOS esittäytyy Macina, joten iOS tunnistetaan
 * myös `navigator.standalone`n olemassaolosta – se on vain iOS:n
 * WebKitissä. Kosketuspisteisiin ei voi luottaa: selaintestien WebKit on
 * «Mac» kosketusnäytöllä, ja ohje ilmestyisi jokaiseen testiin.
 */
export function alusta(ua: string, standaloneTunnettu: boolean): Alusta {
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/Macintosh/.test(ua) && standaloneTunnettu) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'muu';
}

export function tamaAlusta(): Alusta {
  return alusta(navigator.userAgent, 'standalone' in navigator);
}

export function onAsennettu(): boolean {
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
    return (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

export function ohjeSuljettu(): boolean {
  try {
    return localStorage.getItem(SULJETTU) === '1';
  } catch {
    return false;
  }
}

export function suljeOhje(): void {
  try {
    localStorage.setItem(SULJETTU, '1');
  } catch {
    /* Estetty tallennus: ohje palaa seuraavalla kerralla, mikä on vaaratonta. */
  }
}

/* --- Selaimen oma asennus (Chrome, Android) --- */

interface AsennusKehote extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let kehote: AsennusKehote | null = null;
const kuuntelijat = new Set<() => void>();

/**
 * Kuunnellaan heti käynnistyksessä: selain lähettää tapahtuman kerran
 * latauksen yhteydessä, usein ennen kuin kirjasto on piirretty.
 */
export function kuunteleAsennusta(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    kehote = e as AsennusKehote;
    kuuntelijat.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    kehote = null;
    kuuntelijat.forEach((f) => f());
  });
}

export function voiKehottaa(): boolean {
  return kehote !== null;
}

export function tilaaKehote(f: () => void): () => void {
  kuuntelijat.add(f);
  return () => kuuntelijat.delete(f);
}

/** Selaimen oma asennusikkuna. Kehote kelpaa vain kerran. */
export async function kehota(): Promise<boolean> {
  const k = kehote;
  if (!k) return false;
  kehote = null;
  await k.prompt();
  const { outcome } = await k.userChoice;
  kuuntelijat.forEach((f) => f());
  return outcome === 'accepted';
}
