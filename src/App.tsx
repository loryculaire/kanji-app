import './ui/screens/screens.css';
import { useRoute } from './ui/router';
import { useAppData } from './ui/useAppData';
import { Home } from './ui/screens/Home';
import { Placeholder } from './ui/screens/Placeholder';
import { SelectionEditor } from './ui/screens/SelectionEditor';
import { TracingLab } from './ui/screens/TracingLab';

export function App() {
  const route = useRoute();
  const data = useAppData();
  if (route.name === 'lab') return <TracingLab />;
  if (!data) {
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
      return <Placeholder title="Lancer une séance" />;
    case 'soon':
      return <Placeholder title="À venir" />;
    default:
      return <Home data={data} />;
  }
}
