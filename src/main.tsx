import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/unbounded/latin-800.css';
import './styles.css';
import App from './App';
import { BevestigProvider } from './onderdelen/Bevestig';
import { registreerServiceWorker } from './serviceWorker';
import { vraagBlijvendeOpslag } from './onderdelen/blijvendeOpslag';
import NieuweVersie from './onderdelen/NieuweVersie';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BevestigProvider>
      <App />
      <NieuweVersie />
    </BevestigProvider>
  </StrictMode>,
);

registreerServiceWorker();
void vraagBlijvendeOpslag();
