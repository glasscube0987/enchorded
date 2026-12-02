import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KEYS, LANGS, translate } from '../i18n';
import { SYNC_KOODIT, syncAvain, SyncVirhe, virheTeksti } from './virhe';

describe('SyncVirhe', () => {
  it('jokaisella koodilla on käännös molemmilla kielillä', () => {
    for (const koodi of SYNC_KOODIT) expect(KEYS, koodi).toContain(syncAvain(koodi));
  });

  it('käyttöliittymä kääntää virheen arvoineen käyttäjän kielelle', () => {
    const virhe = new SyncVirhe('tooNew', { backup: 9, app: 4 });
    for (const lang of LANGS) {
      const teksti = virheTeksti(virhe, (k, p) => translate(lang, k, p));
      expect(teksti).toContain('9');
      expect(teksti).toContain('4');
      expect(teksti).not.toContain('{');
    }
    expect(virheTeksti(virhe, (k, p) => translate('en', k, p))).toMatch(/newer version/);
    expect(virheTeksti(virhe, (k, p) => translate('fi', k, p))).toMatch(/uudemmasta versiosta/);
  });

  it('muu virhe näkyy sellaisenaan', () => {
    expect(virheTeksti(new Error('levy täynnä'), (k) => k)).toBe('levy täynnä');
    expect(virheTeksti('outo', (k) => k)).toBe('outo');
  });

  /* Lause valmiina virheessä ohittaisi käännöksen: tässä hakemistossa
     virheet ovat koodeja. */
  it('lib/sync ei heitä valmiita lauseita', () => {
    const kansio = 'src/lib/sync';
    for (const nimi of readdirSync(kansio).filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts'))) {
      const lahde = readFileSync(`${kansio}/${nimi}`, 'utf8');
      expect(lahde, nimi).not.toMatch(/new Error\(/);
    }
  });
});
