import { describe, expect, it } from 'vitest';
import { avainSiirrot } from './muutto';

describe('avainSiirrot', () => {
  it('vanhat avaimet saavat uuden etuliitteen', () => {
    expect(avainSiirrot(['sanoittaja.theme', 'sanoittaja.dropbox.refresh'], () => false)).toEqual([
      ['sanoittaja.theme', 'enchorded.theme'],
      ['sanoittaja.dropbox.refresh', 'enchorded.dropbox.refresh'],
    ]);
  });

  /* Uudella nimellä jo tehty valinta on tuoreempi kuin vanha. */
  it('olemassa olevaa uutta avainta ei ylikirjoiteta', () => {
    expect(avainSiirrot(['sanoittaja.theme', 'sanoittaja.lang'], (k) => k === 'enchorded.theme')).toEqual([
      ['sanoittaja.lang', 'enchorded.lang'],
    ]);
  });

  it('muihin avaimiin ei kosketa, ei myöskään testiversion vanhoihin', () => {
    expect(avainSiirrot(['enchorded.theme', 'muu', 'sanoittaja-beta.lang', 'sanoittajax'], () => false)).toEqual([]);
  });
});
