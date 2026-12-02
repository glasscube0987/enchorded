/**
 * Varmuuskopioinnin ja pilven virheet koodeina eikä valmiina lauseina.
 *
 * `lib/sync` kirjoitti virheensä suomeksi, ja ne näkyivät sellaisinaan myös
 * englanninkieliselle käyttäjälle – beta-käyttäjistä osa ei lue suomea.
 * Logiikka ei tiedä käyttäjän kieltä eikä sen pidäkään, joten se antaa koodin
 * ja arvot, ja käyttöliittymä kääntää (`virheTeksti`).
 *
 * `message` on silti luettava, koska se päätyy konsoliin ja kaatumisnäkymään.
 */
import type { Key, T } from '../i18n';

export const SYNC_KOODIT = [
  'notBackup',
  'tooNew',
  'dropboxAuth',
  'dropboxExpired',
  'dropboxRefresh',
  'dropboxNoToken',
  'dropboxUpload',
  'dropboxNoRead',
  'dropboxList',
  'googleLibrary',
  'googleAuth',
  'googleRequest',
] as const;

export type SyncKoodi = (typeof SYNC_KOODIT)[number];

export type SyncArvot = Record<string, string | number>;

export class SyncVirhe extends Error {
  readonly koodi: SyncKoodi;
  readonly arvot: SyncArvot;

  constructor(koodi: SyncKoodi, arvot: SyncArvot = {}) {
    super(Object.keys(arvot).length > 0 ? `${koodi}: ${JSON.stringify(arvot)}` : koodi);
    this.name = 'SyncVirhe';
    this.koodi = koodi;
    this.arvot = arvot;
  }
}

export function syncAvain(koodi: SyncKoodi): Key {
  return `sync.error.${koodi}` as Key;
}

/** Virhe käyttäjälle: synkronoinnin virhe käännettynä, muu sellaisenaan. */
export function virheTeksti(err: unknown, t: T): string {
  if (err instanceof SyncVirhe) return t(syncAvain(err.koodi), err.arvot);
  return err instanceof Error ? err.message : String(err);
}
