import { useId, useRef } from 'react';
import { formatDate, useI18n } from '../lib/i18n';
import { MUUTOKSET } from '../lib/muutokset';
import { pvmAikaleimaksi } from '../lib/versio';
import { useDialog } from './useDialog';

interface Props {
  onClose: () => void;
}

/*
 * Muutosloki asetusten Tietoja-osiosta. Rivit ovat käyttäjän kielellä
 * suoraan lokista (`lib/muutokset.ts`); vain otsikko ja painike ovat t():n
 * kautta.
 */
export default function ChangelogSheet({ onClose }: Props) {
  const { t, lang } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const otsikko = useId();
  useDialog(ref, onClose);

  return (
    <div className="overlay" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={otsikko}
        className="sheet changelog-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={otsikko}>{t('about.whatsNew')}</h2>
        {MUUTOKSET.map((m) => (
          <section key={m.versio} className="changelog-entry">
            <h3 className="changelog-version">
              {m.versio}
              <span className="changelog-date">{formatDate(pvmAikaleimaksi(m.pvm), lang)}</span>
            </h3>
            <ul>
              {m[lang].map((rivi) => (
                <li key={rivi}>{rivi}</li>
              ))}
            </ul>
          </section>
        ))}
        <div className="button-row">
          <button className="primary" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
