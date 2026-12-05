/** Message d'un écran : réussite, information ou erreur ; null pour rien. */
export type Message = { kind: 'ok' | 'info' | 'error'; text: string } | null;

/** Une erreur est annoncée comme alerte, le reste comme statut. */
export function StatusMessage({ message }: { message: Message }) {
  if (!message) return null;
  if (message.kind === 'error') {
    return (
      <p role="alert" className="error">
        {message.text}
      </p>
    );
  }
  return (
    <p role="status" className={`status${message.kind === 'info' ? ' info' : ''}`}>
      {message.text}
    </p>
  );
}

/**
 * Après un téléchargement, l'app ne peut pas savoir si le fichier a été enregistré : elle le demande.
 * « Oui, je l'ai » marque la sauvegarde faite ; « Non » ne marque rien.
 */
export function SavedQuestion({ fileName, busy, onYes, onNo }: {
  fileName: string;
  busy: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="confirm" data-testid="question-fichier" role="group" aria-label="Fichier enregistré ?">
      <p>
        Le fichier est-il bien enregistré ? Vérifie que {fileName} est dans l’app Fichiers (ou Téléchargements).
      </p>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={onYes}>
        Oui, je l’ai
      </button>
      <button type="button" className="btn" disabled={busy} onClick={onNo}>
        Non
      </button>
    </div>
  );
}
