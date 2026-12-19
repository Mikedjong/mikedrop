import { useEffect, useState } from 'react';
import { InlogEldersFout, isCallbackPagina, verwerkCallback } from './spotify/auth';
import { useRoute } from './router';
import { isTvPagina } from './online/config';
import TvScherm from './schermen/TvScherm';
import Koppelen from './schermen/Koppelen';
import Start from './schermen/Start';
import Kaartsets from './schermen/Kaartsets';
import SetDetail from './schermen/SetDetail';
import Privacy from './schermen/Privacy';
import Spelen from './schermen/Spelen';
import Spel from './schermen/Spel';
import Instellingen from './schermen/Instellingen';
import Scannen from './schermen/Scannen';
import PdfMaken from './schermen/PdfMaken';
import InlogOverzetten from './schermen/InlogOverzetten';
import Installeren from './schermen/Installeren';
import Meespelen from './schermen/Meespelen';
import Tafelscherm from './schermen/Tafelscherm';
import Tournee from './tournee/Tournee';
import TourneeInstellen from './tournee/TourneeInstellen';

// Buiten het component, zodat de login maar één keer verwerkt wordt
// (React draait effecten in de ontwikkelmodus twee keer).
let callback: Promise<void> | null = null;

export default function App() {
  const [bezig, setBezig] = useState(isCallbackPagina);
  const [loginFout, setLoginFout] = useState<string | null>(null);
  const [inlogcode, setInlogcode] = useState<string | null>(null);
  const route = useRoute();

  useEffect(() => {
    if (!bezig) return;
    callback ??= verwerkCallback();
    callback
      .catch((e: Error) => (e instanceof InlogEldersFout ? setInlogcode(e.inlogcode) : setLoginFout(e.message)))
      .finally(() => setBezig(false));
  }, [bezig]);

  if (isTvPagina()) return <TvScherm />;
  if (bezig) return <div className="laden">Inloggen…</div>;
  if (inlogcode) return <InlogOverzetten inlogcode={inlogcode} />;
  switch (route.naam) {
    case 'sets':
      return <Kaartsets />;
    case 'set':
      return <SetDetail key={route.id} id={route.id} />;
    case 'privacy':
      return <Privacy />;
    case 'spelen':
      return <Spelen stap={route.stap} />;
    case 'spel':
      return <Spel />;
    case 'instellingen':
      return <Instellingen />;
    case 'scan':
      return <Scannen />;
    case 'installeren':
      return <Installeren />;
    case 'mee':
      return <Meespelen code={route.code} />;
    case 'tafel':
      return <Tafelscherm code={route.code} />;
    case 'koppel':
      return <Koppelen key={route.code ?? ''} code={route.code} />;
    case 'tournee':
      return <Tournee />;
    case 'tourneeInstellen':
      return <TourneeInstellen stap={route.stap} />;
    case 'pdf':
      return <PdfMaken key={route.id} id={route.id} />;
    default:
      return <Start loginFout={loginFout} />;
  }
}
