import { useEffect, useState } from 'react';
import { isCallbackPagina, verwerkCallback } from './spotify/auth';
import Start from './schermen/Start';

// Buiten het component, zodat de login maar één keer verwerkt wordt
// (React draait effecten in de ontwikkelmodus twee keer).
let callback: Promise<void> | null = null;

export default function App() {
  const [bezig, setBezig] = useState(isCallbackPagina);
  const [loginFout, setLoginFout] = useState<string | null>(null);

  useEffect(() => {
    if (!bezig) return;
    callback ??= verwerkCallback();
    callback
      .catch((e: Error) => setLoginFout(e.message))
      .finally(() => setBezig(false));
  }, [bezig]);

  if (bezig) return <div className="laden">Inloggen…</div>;
  return <Start loginFout={loginFout} />;
}
