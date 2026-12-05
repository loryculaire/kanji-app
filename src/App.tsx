import { useEffect, useState } from 'react';
import { TracingLab } from './ui/screens/TracingLab';

function useHash() {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

export function App() {
  const hash = useHash();
  if (hash === '#lab') return <TracingLab />;
  return (
    <main>
      <h1>Mes sélections</h1>
    </main>
  );
}
