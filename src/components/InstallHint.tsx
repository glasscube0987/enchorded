import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  kehota,
  ohjeSuljettu,
  onAsennettu,
  suljeOhje,
  tamaAlusta,
  tilaaKehote,
  voiKehottaa,
  type Alusta,
} from '../lib/asennus';
import { useT } from '../lib/i18n';
import Icon from './Icon';
import { useDialog } from './useDialog';

/*
 * Kirjaston yläreunan ilmoitus: asenna kotiruudulle. Näkyy vain kun sovellus
 * ei ole asennettuna ja asennus on mahdollinen – iOS:llä ja Androidilla aina,
 * muualla vain jos selain tarjoaa oman asennuksensa. Piilotus muistetaan.
 */
export default function InstallHint() {
  const t = useT();
  const alusta = useMemo(tamaAlusta, []);
  const [nakyy, setNakyy] = useState(() => !onAsennettu() && !ohjeSuljettu());
  const [voi, setVoi] = useState(voiKehottaa);
  const [ohje, setOhje] = useState(false);
  useEffect(() => tilaaKehote(() => setVoi(voiKehottaa())), []);

  if (!nakyy || (alusta === 'muu' && !voi)) return null;

  function piilota() {
    suljeOhje();
    setNakyy(false);
  }

  return (
    <section className="install-hint" aria-label={t('install.title')}>
      <p>{t('install.hint')}</p>
      <div className="button-row">
        {voi ? (
          <button
            className="primary"
            onClick={async () => {
              if (await kehota()) setNakyy(false);
            }}
          >
            {t('install.install')}
          </button>
        ) : (
          <button className="primary" onClick={() => setOhje(true)}>
            {t('install.how')}
          </button>
        )}
        <button className="ghost" onClick={piilota}>
          {t('install.dismiss')}
        </button>
      </div>
      {ohje && <InstallSheet alusta={alusta} onClose={() => setOhje(false)} />}
    </section>
  );
}

/** Vaiheet alustan mukaan. Lakanan oma komponentti, jotta dialogikoukku saa refinsä. */
function InstallSheet({ alusta, onClose }: { alusta: Alusta; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const otsikko = useId();
  useDialog(ref, onClose);
  const ios = alusta === 'ios';

  return (
    <div className="overlay" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={otsikko}
        className="sheet install-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={otsikko}>{t('install.title')}</h2>
        <ol className="install-steps">
          <li>
            {ios && (
              <span className="install-icon" aria-hidden="true">
                <Icon name="share" size={20} />
              </span>
            )}
            {t(ios ? 'install.ios1' : 'install.android1')}
          </li>
          <li>{t(ios ? 'install.ios2' : 'install.android2')}</li>
          <li>{t(ios ? 'install.ios3' : 'install.android3')}</li>
        </ol>
        {/* iOS:llä kotiruudun sovellus ei näe Safarin tallennusta: ilman tätä
            huomautusta jo kirjoitetut laulut näyttäisivät kadonneen. */}
        {ios && <p className="install-note">{t('install.iosNote')}</p>}
        <div className="button-row">
          <button className="primary" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
