export type DeliveryOutcome = 'shared' | 'downloaded' | 'cancelled';
export interface Delivery {
  outcome: DeliveryOutcome;
  /** Vrai si le partage a échoué (hors annulation) et que le téléchargement l'a remplacé. */
  fellBack: boolean;
}

type ShareNav = Pick<Navigator, 'canShare' | 'share'>;

export function canShareFile(file: File, nav: Partial<ShareNav> = navigator): boolean {
  return typeof nav.canShare === 'function' && typeof nav.share === 'function' && nav.canShare({ files: [file] });
}

/** Déclenche le téléchargement du fichier par un lien `download`. */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Remet le fichier : feuille de partage si possible, sinon (ou si le partage échoue autrement que par
 * annulation) téléchargement. `share` est appelé de façon synchrone : à appeler directement dans le geste.
 */
export async function deliverFile(
  file: File,
  nav: Partial<ShareNav> = navigator,
  download: (f: File) => void = downloadFile,
): Promise<Delivery> {
  let fellBack = false;
  if (canShareFile(file, nav)) {
    try {
      await nav.share!({ files: [file], title: file.name });
      return { outcome: 'shared', fellBack: false };
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return { outcome: 'cancelled', fellBack: false };
      fellBack = true;
    }
  }
  download(file);
  return { outcome: 'downloaded', fellBack };
}

/**
 * Ce que l'app peut conclure d'une remise. Un partage abouti a été accepté par la feuille de partage :
 * la sauvegarde est marquée faite. Après un téléchargement, l'app ne peut pas savoir si le fichier a
 * vraiment été enregistré (cas connu des apps installées sur iPhone) : elle le demande à l'utilisateur.
 */
export function afterDelivery(d: Delivery): 'marquer' | 'demander' | 'rien' {
  if (d.outcome === 'shared') return 'marquer';
  if (d.outcome === 'downloaded') return 'demander';
  return 'rien';
}
