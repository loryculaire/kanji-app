import { Component, type ReactNode } from 'react';
import { exportBackup, markBackupDelivered } from '../../storage/backup';
import { deliverFile } from '../backupDelivery';
import { backupFileName } from './Backup';
import './screens.css';

type Message = { kind: 'ok' | 'info' | 'error'; text: string } | null;

interface State {
  failed: boolean;
  busy: boolean;
  message: Message;
}

/** Recharge l'app à l'accueil (sans l'écran où l'erreur s'est produite). */
function backHome(): void {
  location.replace(location.pathname + location.search);
}

async function prepareFile(): Promise<File> {
  const now = new Date();
  return new File([JSON.stringify(await exportBackup(now))], backupFileName(now), { type: 'application/json' });
}

/**
 * Périmètre d'erreur à la racine : une erreur de rendu inattendue affiche un écran de secours, jamais une
 * page blanche. Si l'erreur vient d'une donnée abîmée, recharger replante : l'écran permet donc de sortir
 * ses données directement depuis la base, sans passer par les autres écrans.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false, busy: false, message: null };
  /** Fichier préparé dès l'erreur : la feuille de partage doit partir dans le geste, sans attente avant elle. */
  private prepared: File | null = null;

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  componentDidCatch(): void {
    prepareFile().then(
      (f) => {
        this.prepared = f;
      },
      () => undefined,
    );
  }

  private save = async () => {
    if (this.state.busy) return;
    this.setState({ busy: true, message: null });
    try {
      let file = this.prepared;
      if (!file) {
        try {
          file = await prepareFile();
        } catch {
          this.setState({
            message: { kind: 'error', text: 'Les données n’ont pas pu être lues dans le téléphone : la sauvegarde est impossible pour l’instant.' },
          });
          return;
        }
      }
      let result;
      try {
        result = await deliverFile(file);
      } catch {
        this.setState({ message: { kind: 'error', text: 'Le fichier n’a pas pu être remis. Réessaie.' } });
        return;
      }
      if (result.outcome === 'cancelled') {
        this.setState({ message: { kind: 'info', text: 'Partage annulé : la sauvegarde n’a pas été faite.' } });
        return;
      }
      await markBackupDelivered(new Date()).catch(() => undefined);
      this.setState({
        message: { kind: 'ok', text: `Sauvegarde remise : ${file.name}. Range ce fichier, par exemple dans iCloud Drive.` },
      });
    } finally {
      this.setState({ busy: false });
    }
  };

  render() {
    if (!this.state.failed) return this.props.children;
    const { busy, message } = this.state;
    return (
      <main className="screen">
        <h1>Un problème est survenu</h1>
        <section className="sec">
          <p>
            L’app a rencontré une erreur inattendue. Tes données ne sont pas perdues : elles restent enregistrées
            dans ce téléphone.
          </p>
          <p>
            Par précaution, sauvegarde-les d’abord dans un fichier. Recharge ensuite l’app ; si l’erreur revient,
            reviens à l’accueil. Si elle revient encore, garde ta sauvegarde : elle contient toutes tes données.
          </p>
          <div className="stack">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void this.save()}>
              Sauvegarder mes données
            </button>
            <button type="button" className="btn" onClick={() => location.reload()}>
              Recharger
            </button>
            <button type="button" className="btn" onClick={backHome}>
              Revenir à l’accueil
            </button>
          </div>
          {message &&
            (message.kind === 'error' ? (
              <p role="alert" className="error">
                {message.text}
              </p>
            ) : (
              <p role="status" className={`status${message.kind === 'info' ? ' info' : ''}`}>
                {message.text}
              </p>
            ))}
        </section>
      </main>
    );
  }
}
