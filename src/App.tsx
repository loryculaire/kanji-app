import './ui/screens/screens.css';
import { useRoute } from './ui/router';
import { useAppData } from './ui/useAppData';
import { About } from './ui/screens/About';
import { Help } from './ui/screens/Help';
import { Backup } from './ui/screens/Backup';
import { Home } from './ui/screens/Home';
import { Launcher } from './ui/screens/Launcher';
import { SelectionEditor } from './ui/screens/SelectionEditor';
import { Settings } from './ui/screens/Settings';
import { Session } from './ui/screens/Session';
import { StorageUnavailable } from './ui/screens/StorageUnavailable';

export function App() {
  const { data, error, warning } = useAppData();
  // Structure fixe : l'apparition de l'avertissement ne remonte pas l'écran (saisie en cours conservée).
  return (
    <>
      {warning && (
        <p role="alert" className="error app-warning" data-testid="alerte-donnees">
          {warning}
        </p>
      )}
      <Screen data={data} error={error} />
    </>
  );
}

function Screen({ data, error }: Pick<ReturnType<typeof useAppData>, 'data' | 'error'>) {
  const route = useRoute();
  if (!data) {
    if (error) return <StorageUnavailable problem={error} />;
    return (
      <main className="screen">
        <h1>Mes sélections</h1>
      </main>
    );
  }
  switch (route.name) {
    case 'editor':
      return <SelectionEditor key={route.id ?? 'nouvelle'} data={data} id={route.id} />;
    case 'launch':
      return <Launcher key={route.id} data={data} id={route.id} />;
    case 'session':
      return (
        <Session
          key={`${route.free ? 'libre' : 'seance'}/${route.id}/${route.exercise}`}
          data={data}
          selectionId={route.id}
          exercise={route.exercise}
          free={route.free}
        />
      );
    case 'settings':
      return <Settings data={data} />;
    case 'backup':
      return <Backup data={data} />;
    case 'about':
      return <About />;
    case 'help':
      return <Help newPerDay={data.settings.newPerDay} />;
    default:
      return <Home data={data} />;
  }
}
