import type { StorageProblem } from '../../storage/availability';
import './screens.css';

/** Le stockage du navigateur ne peut pas être ouvert : on explique pourquoi et quoi faire, sans page blanche. */
export function StorageUnavailable({ problem }: { problem: StorageProblem }) {
  return (
    <main className="screen">
      <h1>Stockage indisponible</h1>
      <section className="sec">
        <p>
          L’app garde tes sélections et ton historique dans le stockage du navigateur, sur ce téléphone.{' '}
          {problem === 'plein'
            ? 'Le téléphone n’a plus de place pour ces données : l’app ne peut pas démarrer.'
            : 'Ce stockage est refusé ou inaccessible pour le moment : l’app ne peut pas démarrer sans lui.'}
        </p>
        <h2>Que faire</h2>
        <ul>
          <li>
            Si tu es en navigation privée, ouvre l’app dans un onglet normal, ou depuis son icône sur l’écran
            d’accueil.
          </li>
          <li>
            Sur iPhone, dans Réglages, puis Safari : « Bloquer tous les cookies » doit être désactivé.
          </li>
          <li>
            Sur Android, dans Chrome : Paramètres, puis Paramètres des sites ; les cookies et données des sites
            doivent être autorisés pour cette adresse.
          </li>
          <li>Si le téléphone est presque plein, libère de la place (photos, apps inutilisées).</li>
        </ul>
        <p>Puis recharge l’app. Ce message n’efface aucune donnée.</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
          Recharger
        </button>
      </section>
    </main>
  );
}
