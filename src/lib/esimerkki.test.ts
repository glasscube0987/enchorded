import { describe, expect, it } from 'vitest';
import { esimerkkiLaulu } from './esimerkki';
import { LANGS } from './i18n';

describe('esimerkkilaulu', () => {
  for (const lang of LANGS) {
    describe(lang, () => {
      const laulu = esimerkkiLaulu(lang);

      it('intro on sointurivi kertausmerkein', () => {
        const intro = laulu.lines[0];
        expect(intro.section?.kind).toBe('intro');
        expect(intro.bars).toHaveLength(4);
        expect(intro.repeats?.[0]?.start).toBe(true);
        expect(intro.repeats?.[intro.bars!.length - 1]?.end).toBe(true);
      });

      it('säkeistö ja kertosäe ovat omina osioinaan', () => {
        expect(laulu.lines.map((l) => l.section?.kind).filter(Boolean)).toEqual(['intro', 'verse', 'chorus']);
      });

      it('soinnut ovat rivin sisällä ja ainakin yksi keskellä sanaa', () => {
        let keskella = 0;
        for (const l of laulu.lines.filter((l) => !l.bars)) {
          expect(l.chords.length, l.text).toBeGreaterThan(0);
          for (const c of l.chords) {
            expect(c.pos).toBeGreaterThanOrEqual(0);
            expect(c.pos).toBeLessThan(l.text.length);
            if (/\p{L}/u.test(l.text[c.pos - 1] ?? '')) keskella++;
          }
        }
        expect(keskella).toBeGreaterThan(0);
      });

      it('tunnukset ovat yksilöllisiä ja laulu on merkitty esimerkiksi', () => {
        const ids = [laulu.id, ...laulu.lines.flatMap((l) => [l.id, ...l.chords.map((c) => c.id)])];
        expect(new Set(ids).size).toBe(ids.length);
        expect(laulu.tags).toHaveLength(1);
        expect(laulu.title).not.toBe('');
      });
    });
  }

  it('kaksi esimerkkiä eivät jaa tunnuksia', () => {
    expect(esimerkkiLaulu('fi').id).not.toBe(esimerkkiLaulu('fi').id);
  });
});
