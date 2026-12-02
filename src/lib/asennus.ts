/**
 * Onko sovellus asennettu kotiruudulle. Selain-API, joten omassa
 * moduulissaan: natiivikuoressa vastaus on aina kyllä.
 *
 * iOS ei tue `display-mode`-kyselyä kaikissa versioissa, mutta kertoo
 * asennetun sovelluksen `navigator.standalone`illa.
 */
export function onAsennettu(): boolean {
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
    return (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}
