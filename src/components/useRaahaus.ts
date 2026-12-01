import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { kohdeIndeksi, reunavieritys, vaisto } from '../lib/dragOrder';

interface Tila {
  lahto: number;
  kohde: number;
  dy: number;
  korkeus: number;
}

/**
 * Listan rivien järjestys raahaamalla kahvasta.
 *
 * Nuolipainikkeilla laulun vieminen pitkän setin toiseen päähän vaati
 * kymmeniä napautuksia. Ele alkaa kahvasta eikä kortista: kortilla on jo
 * vaakaveto (poisto) ja pystyveto (vieritys), eikä kolmas ele samassa paikassa
 * erottuisi niistä luotettavasti. Kahvalla on `touch-action: none`, joten
 * selain ei aloita vieritystä sen päältä.
 *
 * Rivit mitataan kerran raahauksen alussa: väistävät rivit siirtyvät
 * `transform`illa, joka ei muuta asettelua, joten alkuperäiset paikat pätevät
 * koko eleen ajan. Reunan lähellä lista vierii, ja vieritys lasketaan
 * siirtymään mukaan. Muutos tallennetaan kerran, pudotettaessa: jokainen
 * tallennus kirjoittaa kantaan.
 */
export function useRaahaus(lista: RefObject<HTMLElement | null>, onSiirto: (lahto: number, kohde: number) => void) {
  const [tila, setTila] = useState<Tila | null>(null);
  const keskikohdat = useRef<number[]>([]);
  const alkuY = useRef(0);
  const viimeY = useRef(0);
  const kuvaus = useRef<number | null>(null);
  const nykyinen = useRef<Tila | null>(null);

  function paivita() {
    const t = nykyinen.current;
    if (!t) return;
    const dy = viimeY.current + window.scrollY - alkuY.current;
    const kohde = kohdeIndeksi(keskikohdat.current[t.lahto] + dy, keskikohdat.current, t.lahto);
    const seuraava = { ...t, dy, kohde };
    nykyinen.current = seuraava;
    setTila(seuraava);
  }

  function vieritaReunalla() {
    const nopeus = reunavieritys(viimeY.current, 0, window.innerHeight);
    if (nopeus !== 0) {
      window.scrollBy(0, nopeus);
      paivita();
    }
    kuvaus.current = requestAnimationFrame(vieritaReunalla);
  }

  function lopeta(tallenna: boolean) {
    if (kuvaus.current !== null) cancelAnimationFrame(kuvaus.current);
    kuvaus.current = null;
    const t = nykyinen.current;
    nykyinen.current = null;
    setTila(null);
    if (tallenna && t && t.kohde !== t.lahto) onSiirto(t.lahto, t.kohde);
  }

  useEffect(() => () => {
    if (kuvaus.current !== null) cancelAnimationFrame(kuvaus.current);
  }, []);

  function kahva(indeksi: number) {
    return {
      onPointerDown(e: ReactPointerEvent<HTMLElement>) {
        if (e.button > 0) return;
        const rivit = [...(lista.current?.children ?? [])] as HTMLElement[];
        if (!rivit[indeksi]) return;
        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* Kaappaus on vain varmistus; ele toimii ilmankin. */
        }
        const laatikot = rivit.map((r) => r.getBoundingClientRect());
        keskikohdat.current = laatikot.map((b) => b.top + window.scrollY + b.height / 2);
        alkuY.current = e.clientY + window.scrollY;
        viimeY.current = e.clientY;
        const alku = { lahto: indeksi, kohde: indeksi, dy: 0, korkeus: laatikot[indeksi].height };
        nykyinen.current = alku;
        setTila(alku);
        kuvaus.current = requestAnimationFrame(vieritaReunalla);
      },
      onPointerMove(e: ReactPointerEvent<HTMLElement>) {
        if (!nykyinen.current) return;
        viimeY.current = e.clientY;
        paivita();
      },
      onPointerUp() {
        lopeta(true);
      },
      // Järjestelmän keskeyttämä ele (puhelu, ilmoitus) ei siirrä mitään.
      onPointerCancel() {
        lopeta(false);
      },
    };
  }

  /** Rivin siirtymä: raahattava seuraa sormea, väliin jäävät väistävät. */
  function tyyli(indeksi: number): CSSProperties | undefined {
    if (!tila) return undefined;
    const y = indeksi === tila.lahto ? tila.dy : vaisto(indeksi, tila.lahto, tila.kohde, tila.korkeus);
    return { transform: `translateY(${y}px)` };
  }

  return { kahva, tyyli, raahattava: tila?.lahto ?? null };
}
