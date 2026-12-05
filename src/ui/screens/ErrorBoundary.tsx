import { Component, type ReactNode } from 'react';
import './screens.css';

interface State {
  failed: boolean;
}

/** Recharge l'app à l'accueil (sans l'écran où l'erreur s'est produite). */
function backHome(): void {
  location.replace(location.pathname + location.search);
}

/** Périmètre d'erreur à la racine : une erreur de rendu inattendue affiche un écran de secours, jamais une page blanche. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen">
        <h1>Un problème est survenu</h1>
        <section className="sec">
          <p>
            L’app a rencontré une erreur inattendue. Tes données ne sont pas perdues : elles restent enregistrées
            dans ce téléphone.
          </p>
          <p>Recharge l’app. Si l’erreur revient sur cet écran, reviens à l’accueil.</p>
          <div className="stack">
            <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
              Recharger
            </button>
            <button type="button" className="btn" onClick={backHome}>
              Revenir à l’accueil
            </button>
          </div>
        </section>
      </main>
    );
  }
}
