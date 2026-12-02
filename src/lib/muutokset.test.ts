import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MUUTOKSET } from './muutokset';
import { VERSIO } from './versio';

const paketti = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

describe('muutosloki', () => {
  it('uusin merkintä on tämän version', () => {
    expect(MUUTOKSET[0].versio).toBe(paketti.version);
  });

  it('Vite kirjoittaa saman version sovellukseen', () => {
    expect(VERSIO).toBe(paketti.version);
  });

  it('jokaisessa merkinnässä on sama määrä rivejä kummallakin kielellä', () => {
    for (const m of MUUTOKSET) {
      expect(m.fi.length, m.versio).toBeGreaterThan(0);
      expect(m.en.length, m.versio).toBe(m.fi.length);
      for (const rivi of [...m.fi, ...m.en]) expect(rivi.trim(), m.versio).not.toBe('');
    }
  });

  it('merkinnät ovat uusin ensin ja päiväykset ISO-muodossa', () => {
    for (const m of MUUTOKSET) expect(m.pvm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const pvmt = MUUTOKSET.map((m) => m.pvm);
    expect(pvmt).toEqual([...pvmt].sort().reverse());
  });
});
