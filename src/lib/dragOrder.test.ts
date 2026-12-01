import { describe, expect, it } from 'vitest';
import { kohdeIndeksi, reunavieritys, vaisto, VIERITYS_MAKSIMI } from './dragOrder';

const keskikohdat = [50, 150, 250, 350];

describe('pudotuskohta', () => {
  it('pysyy paikallaan kun rivi ei liiku', () => {
    expect(kohdeIndeksi(150, keskikohdat, 1)).toBe(1);
  });

  it('ensimmäiseksi kun rivi viedään ylimmän yli', () => {
    expect(kohdeIndeksi(40, keskikohdat, 3)).toBe(0);
  });

  it('viimeiseksi kun rivi viedään alimman ohi', () => {
    expect(kohdeIndeksi(400, keskikohdat, 0)).toBe(3);
  });

  it('vaihtuu vasta kun naapurin keskikohta ohitetaan', () => {
    expect(kohdeIndeksi(240, keskikohdat, 1)).toBe(1);
    expect(kohdeIndeksi(260, keskikohdat, 1)).toBe(2);
  });
});

describe('väistö', () => {
  it('alaspäin raahattaessa väliin jäävät nousevat', () => {
    expect([0, 1, 2, 3].map((i) => vaisto(i, 0, 2, 100))).toEqual([0, -100, -100, 0]);
  });

  it('ylöspäin raahattaessa väliin jäävät laskevat', () => {
    expect([0, 1, 2, 3].map((i) => vaisto(i, 3, 1, 100))).toEqual([0, 100, 100, 0]);
  });
});

describe('reunavieritys', () => {
  it('keskellä ruutua ei vieritä', () => {
    expect(reunavieritys(400, 0, 800)).toBe(0);
  });

  it('vierittää ylös yläreunassa ja alas alareunassa', () => {
    expect(reunavieritys(10, 0, 800)).toBeLessThan(0);
    expect(reunavieritys(790, 0, 800)).toBeGreaterThan(0);
  });

  it('nopeutuu reunaa kohti eikä ylitä maksimia', () => {
    expect(Math.abs(reunavieritys(60, 0, 800))).toBeLessThan(Math.abs(reunavieritys(10, 0, 800)));
    expect(reunavieritys(-50, 0, 800)).toBe(-VIERITYS_MAKSIMI);
    expect(reunavieritys(900, 0, 800)).toBe(VIERITYS_MAKSIMI);
  });
});
