import './cards/cards.css';

/** Explique comment activer le clavier japonais sur le téléphone. */
export function KeyboardHelp({ onClose }: { onClose: () => void }) {
  return (
    <section className="kb-help" aria-labelledby="kb-help-title">
      <h2 id="kb-help-title">Activer le clavier japonais</h2>
      <p>L’exercice se tape en kana : l’app ne convertit pas les lettres latines.</p>
      <ul>
        <li>
          iPhone : Réglages, Général, Clavier, Claviers, Ajouter un clavier, puis Japonais (Kana ou Romaji).
        </li>
        <li>Android : Réglages, Système, Langues et saisie, Clavier à l’écran, Gboard, Langues, puis Japonais.</li>
        <li>Ensuite, touche le globe (ou la barre d’espace) du clavier pour passer au japonais.</li>
      </ul>
      <button type="button" className="btn kb-help-close" onClick={onClose}>
        Fermer l’aide
      </button>
    </section>
  );
}
