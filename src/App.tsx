import './ui/screens/screens.css';
import { useRoute } from './ui/router';
import { useAppData } from './ui/useAppData';
import { Home } from './ui/screens/Home';
import { Launcher } from './ui/screens/Launcher';
import { Placeholder } from './ui/screens/Placeholder';
import { SelectionEditor } from './ui/screens/SelectionEditor';
import { Session } from './ui/screens/Session';
import { TracingLab } from './ui/screens/TracingLab';

export function App() {
  const route = useRoute();
  const { data, error } = useAppData();
  if (route.name === 'lab') return <TracingLab />;
  if (!data) {
    return (
      <main className="screen">
        <h1>Mes sélections</h1>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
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
    case 'soon':
      return <Placeholder title="À venir" />;
    default:
      return <Home data={data} />;
  }
}
