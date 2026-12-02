import { describe, expect, it } from 'vitest';
import { palauteLinkki, type Tausta } from './palaute';

const tausta: Tausta = {
  versio: '0.5.0',
  commit: 'abc1234',
  kanava: 'beta',
  laite: 'iPhone',
  naytto: '393×852',
  kieli: 'fi',
  asennettu: true,
};

/** Linkin osat takaisin luettaviksi, kuten sähköpostiohjelma ne lukee. */
function pura(linkki: string) {
  const url = new URL(linkki);
  return {
    osoite: url.pathname,
    aihe: url.searchParams.get('subject'),
    runko: url.searchParams.get('body'),
  };
}

describe('palauteLinkki', () => {
  it('aihe, johdanto ja taustatiedot päätyvät viestiin', () => {
    const { osoite, aihe, runko } = pura(
      palauteLinkki('palaute@example.com', 'Enchorded 0.5.0 – palaute', 'Kirjoita palautteesi tähän:', tausta),
    );
    expect(osoite).toBe('palaute@example.com');
    expect(aihe).toBe('Enchorded 0.5.0 – palaute');
    expect(runko).toBe(
      'Kirjoita palautteesi tähän:\r\n\r\n\r\n\r\n—\r\nEnchorded 0.5.0 (abc1234 beta)\r\niPhone · 393×852 · app · fi',
    );
  });

  it('erikoismerkit eivät riko linkkiä', () => {
    const linkki = palauteLinkki('a@example.com', 'Aihe & muuta?', 'a=b#c', tausta);
    expect(linkki).not.toMatch(/[ #]/);
    expect(pura(linkki).aihe).toBe('Aihe & muuta?');
    expect(pura(linkki).runko?.startsWith('a=b#c')).toBe(true);
  });

  it('tuotannon selainkäyttö ilman committia', () => {
    const { runko } = pura(
      palauteLinkki('a@example.com', 'x', 'y', { ...tausta, commit: '', kanava: 'prod', asennettu: false }),
    );
    expect(runko).toContain('Enchorded 0.5.0\r\n');
    expect(runko).toContain('· browser ·');
  });

  it('kaatumisen virheteksti mukaan lyhennettynä', () => {
    const virhe = 'x'.repeat(1000);
    const { runko } = pura(palauteLinkki('a@example.com', 'x', 'y', { ...tausta, virhe }));
    expect(runko?.endsWith('\r\n' + 'x'.repeat(300))).toBe(true);
  });
});
