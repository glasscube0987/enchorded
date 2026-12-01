import { useEffect, useMemo, useState } from 'react';
import { cachedSvg, renderToSvg } from '../lib/abcRender';
import { useT } from '../lib/i18n';
import { melodyText, melodyToAbc } from '../lib/melody';
import { loadNotation } from '../lib/notation';
import type { Melody } from '../lib/types';

interface Props {
  melody: Melody;
  songKey: string;
  /** Montako tahtia riville; live-tila rivittää, tuloste ja editori eivät. */
  barsPerLine?: number;
}

/**
 * Melodiarivin nuottikuva.
 *
 * Kirjaston latauksen ajan – ja jos se ei lataudu lainkaan, esimerkiksi
 * lavalla ilman verkkoa – näytetään sävelnimet tekstinä. Tyhjä rivi kesken
 * keikan olisi pahin vaihtoehto.
 */
export default function MelodyStaff({ melody, songKey, barsPerLine = 4 }: Props) {
  const t = useT();
  const { abc } = useMemo(() => melodyToAbc(melody, songKey, { barsPerLine }), [melody, songKey, barsPerLine]);
  const opts = useMemo(() => ({ tab: melody.tab, barsPerLine }), [melody.tab, barsPerLine]);
  const [svg, setSvg] = useState<string | undefined>(() => cachedSvg(abc, opts));
  const teksti = melodyText(melody, songKey, loadNotation());

  useEffect(() => {
    let voimassa = true;
    const valmis = cachedSvg(abc, opts);
    if (valmis !== undefined) {
      setSvg(valmis);
      return;
    }
    setSvg(undefined);
    renderToSvg(abc, opts).then(
      (merkit) => voimassa && setSvg(merkit),
      () => {
        /* Varateksti jää näkyviin; virhe ei koske tallennettua dataa. */
      },
    );
    return () => {
      voimassa = false;
    };
  }, [abc, opts]);

  const nimi = t('melody.label', { notes: teksti || '–' });
  if (svg === undefined) {
    return (
      <pre className="melody-text notation" aria-label={nimi}>
        {teksti || '𝄞'}
      </pre>
    );
  }
  return <div className="melody-staff" role="img" aria-label={nimi} dangerouslySetInnerHTML={{ __html: svg }} />;
}
