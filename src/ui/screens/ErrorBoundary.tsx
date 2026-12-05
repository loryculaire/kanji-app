import { Component, type ReactNode } from 'react';
import { exportBackup, markBackupDelivered } from '../../storage/backup';
import { afterDelivery, deliverFile } from '../backupDelivery';
import { SavedQuestion, StatusMessage, type Message } from '../StatusMessage';
import { backupFileName } from './Backup';
import './screens.css';

interface State {
  failed: boolean;
  busy: boolean;
  message: Message;
  /** Fichier téléchargé dont on attend la confirmation. */
  asking: string | null;
  /** Après « Non » : proposer de copier le contenu. */
  offerCopy: boolean;
}

interface Prepared {
  file: File;
  text: string;
}

/** Recharge l'app à l'accueil (sans l'écran où l'erreur s'est produite). */
function backHome(): void {
  location.replace(location.pathname + location.search);
}

async function prepareFile(): Promise<Prepared> {
  const now = new Date();
  const text = JSON.stringify(await exportBackup(now));
  return { file: new File([text], backupFileName(now), { type: 'application/json' }), text };
}

const canCopy = () => typeof navigator.clipboard?.writeText === 'function';

/**
 * Périmètre d'erreur à la racine : une erreur de rendu inattendue affiche un écran de secours, jamais une
 * page blanche. Si l'erreur vient d'une donnée abîmée, recharger replante : l'écran permet donc de sortir
 * ses données directement depuis la base, sans passer par les autres écrans.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false, busy: false, message: null, asking: null, offerCopy: false };
  /** Fichier préparé dès l'erreur : la feuille de partage doit partir dans le geste, sans attente avant elle. */
  private prepared: Prepared | null = null;

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  componentDidCatch(): void {
    prepareFile().then(
      (p) => {
        this.prepared = p;
      },
      () => undefined,
    );
  }

  private save = async () => {
    if (this.state.busy) return;
    this.setState({ busy: true, message: null, asking: null, offerCopy: false });
    try {
      let prepared = this.prepared;
      if (!prepared) {
        try {
          prepared = this.prepared = await prepareFile();
        } catch {
          this.setState({
            message: { kind: 'error', text: 'Les données n’ont pas pu être lues dans le téléphone : la sauvegarde est impossible pour l’instant.' },
          });
          return;
        }
      }
      const { file } = prepared;
      let result;
      try {
        result = await deliverFile(file);
      } catch {
        this.setState({ message: { kind: 'error', text: 'Le fichier n’a pas pu être remis. Réessaie.' } });
        return;
      }
      const next = afterDelivery(result);
      if (next === 'rien') {
        this.setState({ message: { kind: 'info', text: 'Partage annulé : la sauvegarde n’a pas été faite.' } });
      } else if (next === 'marquer') {
        await markBackupDelivered(new Date()).catch(() => undefined);
        this.setState({
          message: { kind: 'ok', text: `Sauvegarde remise : ${file.name}. Range ce fichier, par exemple dans iCloud Drive.` },
        });
      } else {
        this.setState({ message: { kind: 'info', text: `Le fichier ${file.name} a été téléchargé.` }, asking: file.name });
      }
    } finally {
      this.setState({ busy: false });
    }
  };

  private confirmSaved = async (fileName: string) => {
    this.setState({ busy: true, asking: null });
    await markBackupDelivered(new Date()).catch(() => undefined);
    this.setState({
      busy: false,
      message: { kind: 'ok', text: `Sauvegarde enregistrée : ${fileName}. Range ce fichier, par exemple dans iCloud Drive.` },
    });
  };

  private notSaved = () => {
    this.setState({
      asking: null,
      offerCopy: canCopy(),
      message: {
        kind: 'info',
        text: canCopy()
          ? 'La sauvegarde n’est pas faite. Réessaie « Sauvegarder mes données », ou « Copier le contenu » puis colle-le dans un fichier texte.'
          : 'La sauvegarde n’est pas faite. Réessaie « Sauvegarder mes données ».',
      },
    });
  };

  private copy = async () => {
    const prepared = this.prepared;
    if (!prepared) {
      this.setState({ message: { kind: 'error', text: 'Les données n’ont pas pu être lues dans le téléphone : la copie est impossible pour l’instant.' } });
      return;
    }
    try {
      await navigator.clipboard.writeText(prepared.text);
    } catch {
      this.setState({ message: { kind: 'error', text: 'La copie a été refusée par le navigateur. Réessaie « Sauvegarder mes données ».' } });
      return;
    }
    // Le presse-papiers n'est pas un fichier rangé : la sauvegarde n'est pas marquée faite.
    this.setState({
      message: {
        kind: 'info',
        text: 'Contenu copié : colle-le dans un fichier texte (par exemple « app-kanji.json » dans l’app Fichiers), sans rien modifier. Pour restaurer, choisis ce fichier avec « Restaurer ».',
      },
    });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    const { busy, message, asking, offerCopy } = this.state;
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
          <StatusMessage message={message} />
          {asking && (
            <SavedQuestion
              fileName={asking}
              busy={busy}
              onYes={() => void this.confirmSaved(asking)}
              onNo={this.notSaved}
            />
          )}
          {offerCopy && (
            <button type="button" className="btn" disabled={busy} onClick={() => void this.copy()}>
              Copier le contenu
            </button>
          )}
        </section>
      </main>
    );
  }
}
