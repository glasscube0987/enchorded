import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { kuunteleAsennusta } from './lib/asennus';
import { reportFailure } from './lib/failures';
import { applyIosZoomFix } from './lib/iosZoom';
import { siirraVanhaNimi } from './lib/muutto';
import { applyTheme, loadTheme } from './lib/theme';
import { completeDropboxAuthIfReturning } from './lib/sync/dropbox';
import './fonts/fonts.css';
import './styles.css';

async function boot() {
  /* Ennen kaikkea muuta: teema, kieli ja kirjasto luetaan jo uusilta nimiltä.
     Virhe ei estä käynnistystä – vanha kanta on tallessa – mutta näkyy. */
  try {
    await siirraVanhaNimi();
  } catch (err) {
    reportFailure('move', err);
  }
  applyTheme(loadTheme());
  applyIosZoomFix();
  kuunteleAsennusta();
  try {
    await completeDropboxAuthIfReturning();
  } catch (err) {
    console.error(err);
    alert(err instanceof Error ? err.message : String(err));
  }
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
  if ('serviceWorker' in navigator && !import.meta.env.DEV) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW-rekisteröinti epäonnistui', err));
  }
}

boot();
