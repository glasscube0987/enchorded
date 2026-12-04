import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CLIENT_ID, dropboxProvider, kirjautuminenKelpaa } from './dropbox';

/** Kaksi sivua kuten Dropbox ne antaa: ei aikajärjestyksessä. */
const SIVU_1 = {
  entries: [
    { '.tag': 'file', name: 'sanoittaja-varmuuskopio-2026-09-14.json', path_lower: '/a', size: 10, server_modified: '2026-09-14T10:00:00Z' },
    { '.tag': 'folder', name: 'jotain' },
  ],
  cursor: 'kursori-1',
  has_more: true,
};
const SIVU_2 = {
  entries: [
    { '.tag': 'file', name: 'enchorded-varmuuskopio-2026-11-28-iPhone-1a2b.json', path_lower: '/b', size: 20, server_modified: '2026-11-28T18:00:00Z' },
    { '.tag': 'file', name: 'muistiinpano.txt', path_lower: '/c', size: 5, server_modified: '2026-11-29T08:00:00Z' },
  ],
  cursor: 'kursori-2',
  has_more: false,
};

let kutsut: { url: string; body: unknown }[];

beforeEach(() => {
  const store = new Map<string, string>([
    ['enchorded.dropbox.token', 'token'],
    ['enchorded.dropbox.tokenFor', DEFAULT_CLIENT_ID],
  ]);
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as unknown as Storage;
  kutsut = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    kutsut.push({ url, body });
    const sivu = body.cursor === 'kursori-1' ? SIVU_2 : SIVU_1;
    return new Response(JSON.stringify(sivu), { status: 200 });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Dropbox-kopioiden listaus', () => {
  /* Vain ensimmäinen sivu luettiin, ja uudelleenasennettu sovellus näki
     kopiot syyskuuhun asti: uudemmat olivat jatkosivulla. */
  it('lukee kaikki sivut eikä vain ensimmäistä', async () => {
    const kopiot = await dropboxProvider.listBackups!();
    expect(kopiot.map((k) => k.name)).toEqual([
      'enchorded-varmuuskopio-2026-11-28-iPhone-1a2b.json',
      'sanoittaja-varmuuskopio-2026-09-14.json',
    ]);
    expect(kutsut.map((k) => k.url)).toEqual([
      'https://api.dropboxapi.com/2/files/list_folder',
      'https://api.dropboxapi.com/2/files/list_folder/continue',
    ]);
    expect(kutsut[1].body).toEqual({ cursor: 'kursori-1' });
  });
});

describe('kirjautuminenKelpaa', () => {
  const VANHA = 'gvl73tnz8a7by9s';

  it('kirjautuminen kelpaa sille sovellukselle jolla se tehtiin', () => {
    expect(kirjautuminenKelpaa('uusi', 'uusi', '')).toBe(true);
    expect(kirjautuminenKelpaa('vanha', 'uusi', '')).toBe(false);
  });

  /* Kirjanpitoa edeltävä kirjautuminen tehtiin vanhalla oletussovelluksella:
     oletuksen vaihtuessa se ei kelpaa, eikä kopio saa mennä vanhaan kansioon. */
  it('kirjanpitoa edeltävä kirjautuminen kuuluu vanhalle oletukselle', () => {
    expect(kirjautuminenKelpaa(null, VANHA, '')).toBe(true);
    expect(kirjautuminenKelpaa(null, 'uusi', '')).toBe(false);
  });

  it('omalla avaimella tehty vanha kirjautuminen pysyy niin kauan kuin avain on asetuksissa', () => {
    expect(kirjautuminenKelpaa(null, 'oma', 'oma')).toBe(true);
  });
});
